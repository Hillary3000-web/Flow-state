package domain

import (
	"context"
	"encoding/json"
	"time"

	"github.com/google/uuid"
)

// Theme represents user UI theme preference.
type Theme string

const (
	ThemeLight  Theme = "light"
	ThemeDark   Theme = "dark"
	ThemeSystem Theme = "system"
)

// Valid reports whether t is a supported theme.
func (t Theme) Valid() bool {
	return t == ThemeLight || t == ThemeDark || t == ThemeSystem
}

// AuthProvider records how an account was created.
type AuthProvider string

const (
	ProviderEmail  AuthProvider = "email"
	ProviderGoogle AuthProvider = "google"
)

// User represents the core account entity.
type User struct {
	ID           uuid.UUID       `json:"id"`
	Email        string          `json:"email"`
	Username     string          `json:"username"`
	PasswordHash string          `json:"-"` // empty for accounts that only sign in with Google
	HasPassword  bool            `json:"has_password"`
	Provider     AuthProvider    `json:"provider"`
	GoogleSub    string          `json:"-"` // Google account ID; empty when not linked
	FullName     string          `json:"full_name"`
	Avatar       *string         `json:"avatar"`
	Timezone     string          `json:"timezone"`
	Theme        Theme           `json:"theme"`
	Preferences  json.RawMessage `json:"preferences"`
	CreatedAt    time.Time       `json:"created_at"`
	UpdatedAt    time.Time       `json:"updated_at"`
}

// UserRepository defines persistence contracts for User entities.
type UserRepository interface {
	Create(ctx context.Context, user *User) error
	GetByID(ctx context.Context, id uuid.UUID) (*User, error)
	GetByEmail(ctx context.Context, email string) (*User, error)
	GetByUsername(ctx context.Context, username string) (*User, error)
	GetByGoogleSub(ctx context.Context, sub string) (*User, error)
	LinkGoogle(ctx context.Context, id uuid.UUID, sub string) (*User, error)
	UpdateProfile(ctx context.Context, user *User) error
	UpdatePassword(ctx context.Context, id uuid.UUID, passwordHash string) error
	UpdateAvatar(ctx context.Context, id uuid.UUID, avatarURL *string) error
}
