package config

import (
	"strings"
	"testing"
)

func prodConfig() Config {
	return Config{
		Env:          "production",
		DatabaseURL:  "postgres://u:p@db.example.com:5432/postgres?sslmode=require",
		JWTSecret:    strings.Repeat("a", 64),
		CORSOrigins:  []string{"https://pyventure.example.com"},
		MailProvider: "brevo",
	}
}

func TestProductionValid(t *testing.T) {
	if err := prodConfig().validate(); err != nil {
		t.Fatalf("config production valid ditolak: %v", err)
	}
}

func TestProductionRejectsDevSettings(t *testing.T) {
	cases := map[string]func(*Config){
		"jwt pendek":      func(c *Config) { c.JWTSecret = strings.Repeat("a", 20) },
		"jwt placeholder": func(c *Config) { c.JWTSecret = exampleJWTSecret },
		"cors localhost":  func(c *Config) { c.CORSOrigins = []string{"https://localhost:5173"} },
		"cors http":       func(c *Config) { c.CORSOrigins = []string{"http://pyventure.example.com"} },
		"cors campur":     func(c *Config) { c.CORSOrigins = append(c.CORSOrigins, "http://localhost:5173") },
		"ssl dimatikan":   func(c *Config) { c.DatabaseURL += "&sslmode=disable" },
		"email console":   func(c *Config) { c.MailProvider = "console" },
	}
	for name, mutate := range cases {
		t.Run(name, func(t *testing.T) {
			c := prodConfig()
			mutate(&c)
			if err := c.validate(); err == nil {
				t.Fatal("seharusnya ditolak")
			}
		})
	}
}

func TestDevelopmentStaysLenient(t *testing.T) {
	c := Config{
		Env:          "development",
		DatabaseURL:  "postgres://localhost/db",
		JWTSecret:    exampleJWTSecret,
		CORSOrigins:  []string{"http://localhost:5173"},
		MailProvider: "console",
	}
	if err := c.validate(); err != nil {
		t.Fatalf("dev seharusnya lolos: %v", err)
	}
}

func TestSplitList(t *testing.T) {
	got := splitList(" https://a.com/, https://b.com ,,")
	if len(got) != 2 || got[0] != "https://a.com" || got[1] != "https://b.com" {
		t.Fatalf("splitList = %q", got)
	}
}

func TestSplitListNormalizesOrigins(t *testing.T) {
	got := splitList(` "https://py-venture.vercel.app/register" , https://a.com/ ,'https://b.com'`)
	want := []string{"https://py-venture.vercel.app", "https://a.com", "https://b.com"}
	if len(got) != len(want) {
		t.Fatalf("got %v", got)
	}
	for i := range want {
		if got[i] != want[i] {
			t.Fatalf("got %v, want %v", got, want)
		}
	}
}
