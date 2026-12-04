package profile

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"time"

	"github.com/lib/pq"

	"pyventure/internal/course"
)

var (
	ErrNotFound      = errors.New("user tidak ditemukan")
	ErrUsernameTaken = errors.New("username sudah dipakai")
	ErrSelf          = errors.New("tidak bisa berteman dengan diri sendiri")
	ErrTooMany       = errors.New("terlalu banyak permintaan pertemanan yang belum dijawab")
)

type Repo struct{ DB *sql.DB }

func mediaURL(id, kind string, at *time.Time) *string {
	if at == nil {
		return nil
	}
	u := fmt.Sprintf("/api/media/%s/%s?v=%d", id, kind, at.Unix())
	return &u
}

// relationSQL: status hubungan $1 (aku) dengan p.id, dari sudut pandangku.
const relationSQL = `
	CASE
		WHEN p.id = $1 THEN 'self'
		WHEN f.status = 'accepted' THEN 'friends'
		WHEN f.requester_id = $1 THEN 'outgoing'
		WHEN f.addressee_id = $1 THEN 'incoming'
		ELSE 'none'
	END`

const friendJoinSQL = `
	LEFT JOIN friendships f
	  ON LEAST(f.requester_id, f.addressee_id) = LEAST(p.id, $1::uuid)
	 AND GREATEST(f.requester_id, f.addressee_id) = GREATEST(p.id, $1::uuid)`

// UserID mencari id dari username (tanpa membedakan huruf besar/kecil).
func (r *Repo) UserID(ctx context.Context, username string) (string, error) {
	var id string
	err := r.DB.QueryRowContext(ctx, `SELECT id FROM profiles WHERE lower(username) = lower($1)`, username).Scan(&id)
	if errors.Is(err, sql.ErrNoRows) {
		return "", ErrNotFound
	}
	return id, err
}

// Get mengambil profil lengkap targetID dilihat oleh viewerID.
func (r *Repo) Get(ctx context.Context, viewerID, targetID string) (*Profile, error) {
	p := &Profile{Badges: []Badge{}}
	var email string
	var avatarAt, bannerAt *time.Time
	var rank sql.NullInt64
	err := r.DB.QueryRowContext(ctx, `
		WITH ranked AS (
			SELECT profile_id,
			       RANK() OVER (ORDER BY xp DESC, badges DESC, last_activity ASC NULLS LAST) AS rank
			FROM user_scores WHERE xp > 0
		)
		SELECT p.id, p.username, p.email, COALESCE(p.display_name, ''), COALESCE(p.bio, ''),
		       COALESCE(p.location, ''), p.banner_preset, p.accent, p.created_at,
		       us.xp, us.exercises_solved, us.badges, rk.rank,
		       (SELECT COUNT(*) FROM friendships x
		        WHERE x.status = 'accepted' AND (x.requester_id = p.id OR x.addressee_id = p.id)),
		       (SELECT updated_at FROM profile_media WHERE profile_id = p.id AND kind = 'avatar'),
		       (SELECT updated_at FROM profile_media WHERE profile_id = p.id AND kind = 'banner'),
		       `+relationSQL+`
		FROM profiles p
		JOIN user_scores us ON us.profile_id = p.id
		LEFT JOIN ranked rk ON rk.profile_id = p.id
		`+friendJoinSQL+`
		WHERE p.id = $2`, viewerID, targetID,
	).Scan(&p.ID, &p.Username, &email, &p.DisplayName, &p.Bio, &p.Location, &p.BannerPreset, &p.Accent,
		&p.JoinedAt, &p.XP, &p.ExercisesSolved, &p.BadgesTotal, &rank, &p.FriendsCount,
		&avatarAt, &bannerAt, &p.Relation)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	if p.Relation == RelSelf {
		p.Email = email // email tidak pernah dikirim ke user lain
		if err := r.DB.QueryRowContext(ctx,
			`SELECT COUNT(*) FROM friendships WHERE addressee_id = $1 AND status = 'pending'`, targetID,
		).Scan(&p.FriendRequests); err != nil {
			return nil, err
		}
	}
	p.Rank = int(rank.Int64)
	p.Score = p.XP * 10
	p.Level, p.LevelName, _, _ = course.LevelFor(p.XP)
	p.AvatarURL = mediaURL(p.ID, "avatar", avatarAt)
	p.BannerURL = mediaURL(p.ID, "banner", bannerAt)

	rows, err := r.DB.QueryContext(ctx, `
		SELECT b.code, b.name, b.category, b.description, ub.earned_at
		FROM user_badges ub JOIN badges b ON b.id = ub.badge_id
		WHERE ub.profile_id = $1 ORDER BY b.position`, targetID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	for rows.Next() {
		var b Badge
		if err := rows.Scan(&b.Code, &b.Name, &b.Category, &b.Description, &b.EarnedAt); err != nil {
			return nil, err
		}
		p.Badges = append(p.Badges, b)
	}
	return p, rows.Err()
}

// Update menyimpan perubahan profil (field nil tidak diubah).
func (r *Repo) Update(ctx context.Context, userID string, u Update) error {
	_, err := r.DB.ExecContext(ctx, `
		UPDATE profiles SET
			username      = COALESCE($2, username),
			display_name  = COALESCE($3, display_name),
			bio           = COALESCE($4, bio),
			location      = COALESCE($5, location),
			banner_preset = COALESCE($6, banner_preset),
			accent        = COALESCE($7, accent),
			updated_at    = now()
		WHERE id = $1`,
		userID, u.Username, u.DisplayName, u.Bio, u.Location, u.BannerPreset, u.Accent)
	var pqErr *pq.Error
	if errors.As(err, &pqErr) && pqErr.Code == "23505" {
		return ErrUsernameTaken
	}
	return err
}

func (r *Repo) PasswordHash(ctx context.Context, userID string) (string, error) {
	var h string
	err := r.DB.QueryRowContext(ctx, `SELECT password_hash FROM profiles WHERE id = $1`, userID).Scan(&h)
	return h, err
}

func (r *Repo) SetPasswordHash(ctx context.Context, userID, hash string) error {
	_, err := r.DB.ExecContext(ctx,
		`UPDATE profiles SET password_hash = $2, updated_at = now() WHERE id = $1`, userID, hash)
	return err
}

/* ---------- Media ---------- */

func (r *Repo) SaveMedia(ctx context.Context, userID, kind, contentType string, data []byte) error {
	_, err := r.DB.ExecContext(ctx, `
		INSERT INTO profile_media (profile_id, kind, content_type, data, updated_at)
		VALUES ($1, $2, $3, $4, now())
		ON CONFLICT (profile_id, kind)
		DO UPDATE SET content_type = EXCLUDED.content_type, data = EXCLUDED.data, updated_at = now()`,
		userID, kind, contentType, data)
	return err
}

func (r *Repo) DeleteMedia(ctx context.Context, userID, kind string) error {
	_, err := r.DB.ExecContext(ctx, `DELETE FROM profile_media WHERE profile_id = $1 AND kind = $2`, userID, kind)
	return err
}

func (r *Repo) Media(ctx context.Context, userID, kind string) (contentType string, data []byte, at time.Time, err error) {
	err = r.DB.QueryRowContext(ctx,
		`SELECT content_type, data, updated_at FROM profile_media WHERE profile_id = $1 AND kind = $2`,
		userID, kind).Scan(&contentType, &data, &at)
	if errors.Is(err, sql.ErrNoRows) {
		err = ErrNotFound
	}
	return
}

/* ---------- Pencarian & pertemanan ---------- */

// cardSelect: kolom Card untuk profiles p (dengan friendships f & user_scores us).
const cardSelect = `
	SELECT p.username, COALESCE(p.display_name, ''), p.id, p.accent, us.xp,
	       (SELECT updated_at FROM profile_media WHERE profile_id = p.id AND kind = 'avatar'),
	       ` + relationSQL + `, f.accepted_at, f.created_at`

func (r *Repo) scanCards(rows *sql.Rows) ([]Card, error) {
	defer rows.Close()
	cards := []Card{}
	for rows.Next() {
		var c Card
		var id string
		var avatarAt, acceptedAt, createdAt *time.Time
		if err := rows.Scan(&c.Username, &c.DisplayName, &id, &c.Accent, &c.XP, &avatarAt,
			&c.Relation, &acceptedAt, &createdAt); err != nil {
			return nil, err
		}
		c.AvatarURL = mediaURL(id, "avatar", avatarAt)
		c.Level, c.LevelName, _, _ = course.LevelFor(c.XP)
		if c.Relation == RelFriends {
			c.Since = acceptedAt
		} else {
			c.Since = createdAt
		}
		cards = append(cards, c)
	}
	return cards, rows.Err()
}

// Search mencari user berdasarkan username / nama tampilan (maks 12, tanpa diri sendiri).
func (r *Repo) Search(ctx context.Context, userID, q string) ([]Card, error) {
	rows, err := r.DB.QueryContext(ctx, cardSelect+`
		FROM profiles p
		JOIN user_scores us ON us.profile_id = p.id
		`+friendJoinSQL+`
		WHERE p.id <> $1 AND p.email_verified_at IS NOT NULL
		  AND (p.username ILIKE $2 OR p.display_name ILIKE $2)
		ORDER BY (lower(p.username) = lower($3)) DESC, (p.username ILIKE $4) DESC, us.xp DESC, p.username
		LIMIT 12`, userID, likePattern(q), q, likePattern(q)[1:])
	if err != nil {
		return nil, err
	}
	return r.scanCards(rows)
}

// Friends: semua baris pertemanan milik userID (teman, permintaan masuk & keluar).
func (r *Repo) Friends(ctx context.Context, userID string) ([]Card, error) {
	rows, err := r.DB.QueryContext(ctx, cardSelect+`
		FROM friendships f
		JOIN profiles p ON p.id = CASE WHEN f.requester_id = $1 THEN f.addressee_id ELSE f.requester_id END
		JOIN user_scores us ON us.profile_id = p.id
		WHERE f.requester_id = $1 OR f.addressee_id = $1
		ORDER BY us.xp DESC, p.username`, userID)
	if err != nil {
		return nil, err
	}
	return r.scanCards(rows)
}

// AddFriend mengirim permintaan pertemanan, atau menerima bila dia sudah lebih dulu
// mengirim permintaan ke aku. Mengembalikan status hubungan setelahnya.
func (r *Repo) AddFriend(ctx context.Context, userID, targetID string) (string, error) {
	if userID == targetID {
		return "", ErrSelf
	}
	tx, err := r.DB.BeginTx(ctx, nil)
	if err != nil {
		return "", err
	}
	defer tx.Rollback()

	var requester, status string
	err = tx.QueryRowContext(ctx, `
		SELECT requester_id, status FROM friendships
		WHERE LEAST(requester_id, addressee_id) = LEAST($1::uuid, $2::uuid)
		  AND GREATEST(requester_id, addressee_id) = GREATEST($1::uuid, $2::uuid)
		FOR UPDATE`, userID, targetID).Scan(&requester, &status)
	switch {
	case errors.Is(err, sql.ErrNoRows):
		var pending int
		if err := tx.QueryRowContext(ctx,
			`SELECT COUNT(*) FROM friendships WHERE requester_id = $1 AND status = 'pending'`, userID,
		).Scan(&pending); err != nil {
			return "", err
		}
		if pending >= maxPending {
			return "", ErrTooMany
		}
		if _, err := tx.ExecContext(ctx,
			`INSERT INTO friendships (requester_id, addressee_id) VALUES ($1, $2)
			 ON CONFLICT DO NOTHING`, userID, targetID); err != nil {
			return "", err
		}
		return RelOutgoing, tx.Commit()
	case err != nil:
		return "", err
	case status == "accepted":
		return RelFriends, nil
	case requester == userID:
		return RelOutgoing, nil
	}
	// Dia yang meminta -> terima.
	if _, err := tx.ExecContext(ctx, `
		UPDATE friendships SET status = 'accepted', accepted_at = now()
		WHERE requester_id = $2 AND addressee_id = $1`, userID, targetID); err != nil {
		return "", err
	}
	return RelFriends, tx.Commit()
}

// AcceptFriend hanya menerima permintaan masuk (tidak membuat permintaan baru).
func (r *Repo) AcceptFriend(ctx context.Context, userID, targetID string) (bool, error) {
	res, err := r.DB.ExecContext(ctx, `
		UPDATE friendships SET status = 'accepted', accepted_at = now()
		WHERE requester_id = $2 AND addressee_id = $1 AND status = 'pending'`, userID, targetID)
	if err != nil {
		return false, err
	}
	n, err := res.RowsAffected()
	return n > 0, err
}

// RemoveFriend: putus pertemanan, batalkan permintaan keluar, atau tolak permintaan masuk.
func (r *Repo) RemoveFriend(ctx context.Context, userID, targetID string) error {
	_, err := r.DB.ExecContext(ctx, `
		DELETE FROM friendships
		WHERE (requester_id = $1 AND addressee_id = $2) OR (requester_id = $2 AND addressee_id = $1)`,
		userID, targetID)
	return err
}
