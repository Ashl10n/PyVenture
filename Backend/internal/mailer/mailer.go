// Package mailer: pengirim email (kode verifikasi).
//
// MAIL_PROVIDER memilih cara kirim:
//   - console (default): email TIDAK dikirim; isinya dicetak di terminal backend (mode dev).
//   - brevo: lewat HTTP API Brevo. Dipakai di hosting gratis seperti Render, yang
//     memblokir port SMTP (25/465/587).
//   - smtp: SMTP biasa (mis. Gmail + App Password) untuk lokal/VPS.
package mailer

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"net/mail"
	"net/smtp"
	"os"
	"strings"
	"time"
)

// Message: satu email. HTML opsional (klien email yang tidak mendukung HTML
// menampilkan Text).
type Message struct {
	To, Subject, Text, HTML string
}

type Sender interface {
	Send(msg Message) error
}

// ---------- Brevo (HTTP API) ----------

const brevoURL = "https://api.brevo.com/v3/smtp/email"

type Brevo struct {
	APIKey    string
	FromEmail string // harus alamat pengirim yang sudah diverifikasi di Brevo
	FromName  string
	BaseURL   string       // kosong = API Brevo asli (diisi saat tes)
	Client    *http.Client // kosong = timeout 10 detik
}

func (b Brevo) Send(msg Message) error {
	type addr struct {
		Email string `json:"email"`
		Name  string `json:"name,omitempty"`
	}
	body, err := json.Marshal(struct {
		Sender      addr   `json:"sender"`
		To          []addr `json:"to"`
		Subject     string `json:"subject"`
		TextContent string `json:"textContent"`
		HTMLContent string `json:"htmlContent,omitempty"`
	}{addr{b.FromEmail, b.FromName}, []addr{{Email: msg.To}}, msg.Subject, msg.Text, msg.HTML})
	if err != nil {
		return err
	}

	url := b.BaseURL
	if url == "" {
		url = brevoURL
	}
	req, err := http.NewRequest(http.MethodPost, url, bytes.NewReader(body))
	if err != nil {
		return err
	}
	req.Header.Set("api-key", b.APIKey)
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Accept", "application/json")

	client := b.Client
	if client == nil {
		client = &http.Client{Timeout: 10 * time.Second}
	}
	resp, err := client.Do(req)
	if err != nil {
		return fmt.Errorf("brevo: %w", err)
	}
	defer resp.Body.Close()
	if resp.StatusCode/100 != 2 {
		detail, _ := io.ReadAll(io.LimitReader(resp.Body, 512))
		return fmt.Errorf("brevo: status %d: %s", resp.StatusCode, strings.TrimSpace(string(detail)))
	}
	return nil
}

// ---------- SMTP (mis. Gmail dengan App Password) ----------

type SMTP struct {
	Host, Port, User, Pass, From, FromName string
}

func (s SMTP) Send(msg Message) error {
	boundary := "pyventure-boundary-7f3a"
	headers := []string{
		"From: " + s.FromName + " <" + s.From + ">",
		"To: " + msg.To,
		"Subject: " + msg.Subject,
		"MIME-Version: 1.0",
	}
	var body string
	if msg.HTML == "" {
		headers = append(headers, "Content-Type: text/plain; charset=UTF-8")
		body = msg.Text
	} else {
		headers = append(headers, `Content-Type: multipart/alternative; boundary="`+boundary+`"`)
		body = strings.Join([]string{
			"--" + boundary, "Content-Type: text/plain; charset=UTF-8", "", msg.Text,
			"--" + boundary, "Content-Type: text/html; charset=UTF-8", "", msg.HTML,
			"--" + boundary + "--", "",
		}, "\r\n")
	}
	raw := strings.Join(headers, "\r\n") + "\r\n\r\n" + body
	auth := smtp.PlainAuth("", s.User, s.Pass, s.Host)
	return smtp.SendMail(s.Host+":"+s.Port, auth, s.From, []string{msg.To}, []byte(raw))
}

// ---------- Mode dev: cetak ke terminal ----------

type Console struct{}

func (Console) Send(msg Message) error {
	log.Printf("[EMAIL-DEV] ke=%s subjek=%q\n%s", msg.To, msg.Subject, msg.Text)
	return nil
}

// ---------- Pemilihan dari env ----------

// Provider membaca MAIL_PROVIDER. Jika kosong: "smtp" bila SMTP_HOST terisi
// (kompatibel dengan konfigurasi lama), selain itu "console".
func Provider() string {
	p := strings.ToLower(strings.TrimSpace(os.Getenv("MAIL_PROVIDER")))
	switch {
	case p != "":
		return p
	case os.Getenv("SMTP_HOST") != "":
		return "smtp"
	default:
		return "console"
	}
}

// FromEnv membuat Sender sesuai MAIL_PROVIDER.
//
//	brevo: BREVO_API_KEY, MAIL_FROM, MAIL_FROM_NAME (default "PyVenture")
//	smtp:  SMTP_HOST, SMTP_PORT (default 587), SMTP_USER, SMTP_PASS, MAIL_FROM (default SMTP_USER)
func FromEnv() (Sender, error) {
	fromName := os.Getenv("MAIL_FROM_NAME")
	if fromName == "" {
		fromName = "PyVenture"
	}
	from := strings.TrimSpace(os.Getenv("MAIL_FROM"))
	if from == "" {
		from = strings.TrimSpace(os.Getenv("SMTP_FROM")) // nama lama
	}
	// MAIL_FROM harus alamat saja (mis. halo@domain.com). Format "Nama <alamat>"
	// tetap diterima: dipecah jadi alamat + nama (nama dipakai bila MAIL_FROM_NAME kosong).
	if from != "" {
		addr, err := mail.ParseAddress(from)
		if err != nil {
			return nil, fmt.Errorf("MAIL_FROM tidak valid (%v): isi dengan alamat email saja, mis. halo@domain.com", err)
		}
		from = addr.Address
		if addr.Name != "" && os.Getenv("MAIL_FROM_NAME") == "" {
			fromName = addr.Name
		}
	}

	switch p := Provider(); p {
	case "console":
		log.Println("MAIL_PROVIDER=console: email tidak dikirim, kode verifikasi dicetak di terminal ini (mode dev)")
		return Console{}, nil
	case "brevo":
		key := os.Getenv("BREVO_API_KEY")
		if key == "" || from == "" {
			return nil, fmt.Errorf("MAIL_PROVIDER=brevo butuh BREVO_API_KEY dan MAIL_FROM")
		}
		return Brevo{APIKey: key, FromEmail: from, FromName: fromName}, nil
	case "smtp":
		host, user := os.Getenv("SMTP_HOST"), os.Getenv("SMTP_USER")
		if host == "" || user == "" {
			return nil, fmt.Errorf("MAIL_PROVIDER=smtp butuh SMTP_HOST dan SMTP_USER")
		}
		port := os.Getenv("SMTP_PORT")
		if port == "" {
			port = "587"
		}
		if from == "" {
			from = user
		}
		return SMTP{Host: host, Port: port, User: user, Pass: os.Getenv("SMTP_PASS"), From: from, FromName: fromName}, nil
	default:
		return nil, fmt.Errorf("MAIL_PROVIDER harus console, brevo, atau smtp, bukan %q", p)
	}
}
