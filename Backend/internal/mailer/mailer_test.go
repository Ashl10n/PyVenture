package mailer

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestBrevoSendsJSONWithAPIKey(t *testing.T) {
	var got struct {
		Sender                            struct{ Email, Name string }
		To                                []struct{ Email string }
		Subject, TextContent, HTMLContent string
	}
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost || r.Header.Get("api-key") != "kunci-rahasia" {
			t.Errorf("request salah: %s api-key=%q", r.Method, r.Header.Get("api-key"))
		}
		if err := json.NewDecoder(r.Body).Decode(&got); err != nil {
			t.Error(err)
		}
		w.WriteHeader(http.StatusCreated)
		w.Write([]byte(`{"messageId":"<x@brevo>"}`))
	}))
	defer srv.Close()

	b := Brevo{APIKey: "kunci-rahasia", FromEmail: "noreply@contoh.id", FromName: "PyVenture", BaseURL: srv.URL}
	err := b.Send(Message{To: "user@contoh.id", Subject: "Kode", Text: "123456", HTML: "<b>123456</b>"})
	if err != nil {
		t.Fatal(err)
	}
	if got.Sender.Email != "noreply@contoh.id" || got.Sender.Name != "PyVenture" ||
		len(got.To) != 1 || got.To[0].Email != "user@contoh.id" ||
		got.TextContent != "123456" || got.HTMLContent != "<b>123456</b>" {
		t.Fatalf("body salah: %+v", got)
	}
}

func TestBrevoErrorStatus(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusUnauthorized)
		w.Write([]byte(`{"code":"unauthorized","message":"Key not found"}`))
	}))
	defer srv.Close()

	err := Brevo{APIKey: "rahasia-jangan-bocor", FromEmail: "a@b.id", BaseURL: srv.URL}.Send(Message{To: "x@y.id"})
	if err == nil || !strings.Contains(err.Error(), "401") {
		t.Fatalf("error = %v", err)
	}
	if strings.Contains(err.Error(), "rahasia-jangan-bocor") {
		t.Fatal("API key bocor ke pesan error")
	}
}

func TestFromEnv(t *testing.T) {
	cases := []struct {
		env  map[string]string
		want string // tipe Sender, "" = error
	}{
		{map[string]string{}, "mailer.Console"},
		{map[string]string{"MAIL_PROVIDER": "brevo", "BREVO_API_KEY": "k", "MAIL_FROM": "a@b.id"}, "mailer.Brevo"},
		{map[string]string{"MAIL_PROVIDER": "brevo", "BREVO_API_KEY": "k"}, ""},
		{map[string]string{"SMTP_HOST": "smtp.gmail.com", "SMTP_USER": "a@gmail.com"}, "mailer.SMTP"},
		{map[string]string{"MAIL_PROVIDER": "sendgrid"}, ""},
	}
	for _, c := range cases {
		for _, k := range []string{"MAIL_PROVIDER", "BREVO_API_KEY", "MAIL_FROM", "SMTP_HOST", "SMTP_USER", "SMTP_FROM"} {
			t.Setenv(k, c.env[k])
		}
		s, err := FromEnv()
		got := ""
		if err == nil {
			got = typeName(s)
		}
		if got != c.want {
			t.Errorf("env %v: dapat %q (err %v), mau %q", c.env, got, err, c.want)
		}
	}
}

func typeName(v any) string {
	switch v.(type) {
	case Console:
		return "mailer.Console"
	case Brevo:
		return "mailer.Brevo"
	case SMTP:
		return "mailer.SMTP"
	}
	return "?"
}

func TestFromEnvParsesNameAddress(t *testing.T) {
	t.Setenv("MAIL_PROVIDER", "brevo")
	t.Setenv("BREVO_API_KEY", "k")
	t.Setenv("MAIL_FROM_NAME", "")
	for in, want := range map[string]string{
		"halo@contoh.id":             "halo@contoh.id",
		" halo@contoh.id ":           "halo@contoh.id",
		"PyVenture<halo@contoh.id>":  "halo@contoh.id",
		"PyVenture <halo@contoh.id>": "halo@contoh.id",
	} {
		t.Setenv("MAIL_FROM", in)
		s, err := FromEnv()
		if err != nil {
			t.Fatalf("%q: %v", in, err)
		}
		if b := s.(Brevo); b.FromEmail != want || b.FromName != "PyVenture" {
			t.Fatalf("%q -> email %q nama %q", in, b.FromEmail, b.FromName)
		}
	}
	t.Setenv("MAIL_FROM", "bukan-email")
	if _, err := FromEnv(); err == nil {
		t.Fatal("MAIL_FROM tanpa @ harus ditolak saat start")
	}
}
