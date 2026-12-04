package repository

import (
	"context"
	"encoding/json"
	"strings"
	"testing"
	"time"

	"github.com/flowstate/backend/internal/domain"
	"github.com/flowstate/backend/internal/repository/db"
	"github.com/flowstate/backend/internal/usecase"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"
)

// createdRow answers an INSERT ... RETURNING with a new ID and zero values elsewhere.
type createdRow struct{}

func (createdRow) Scan(dest ...interface{}) error {
	if id, ok := dest[0].(*uuid.UUID); ok {
		*id = uuid.New()
	}
	return nil
}

// simpleProtocolText encodes an argument exactly as pgx does in simple-protocol
// mode (see pgx convertSimpleArgument): text format with no known type.
// nil means SQL NULL.
func simpleProtocolText(t *testing.T, arg interface{}) *string {
	t.Helper()
	buf, err := pgtype.NewMap().Encode(0, pgtype.TextFormatCode, arg, nil)
	if err != nil {
		t.Fatalf("pgx cannot encode %T: %v", arg, err)
	}
	if buf == nil {
		return nil
	}
	s := string(buf)
	return &s
}

// assertJSONArg fails unless Postgres would accept the argument as jsonb input.
func assertJSONArg(t *testing.T, column string, arg interface{}) {
	t.Helper()
	text := simpleProtocolText(t, arg)
	if text == nil {
		t.Fatalf("%s: sent as NULL, but the column is NOT NULL", column)
	}
	if !json.Valid([]byte(*text)) {
		t.Fatalf("%s: sent as %q, which Postgres rejects as JSON (invalid input syntax for type json)", column, *text)
	}
}

const createUserPreferencesArg = 6 // $7 preferences in CreateUser

// Regression: email sign-up failed with 400 "invalid input data" because
// preferences was sent as bytea ('\x7b7d') under the simple protocol.
func TestEmailRegistration_SendsValidInsert(t *testing.T) {
	rec := &recordingDB{row: createdRow{}}
	jwtMgr := usecase.NewJWTManager("test-secret-key-123456789012345678", time.Minute, time.Hour)
	auth := usecase.NewAuthUsecase(NewUserRepository(db.New(rec)), jwtMgr)

	res, err := auth.Register(context.Background(), usecase.RegisterInput{
		Email:    "Ada@Example.com",
		Username: "ada",
		Password: "correct-horse-battery",
		FullName: "Ada Lovelace",
	})
	if err != nil {
		t.Fatalf("Register: %v", err)
	}
	if res.Tokens.AccessToken == "" || res.User.ID == uuid.Nil {
		t.Fatal("expected a user and tokens")
	}

	if !strings.Contains(rec.sql, "INSERT INTO users") {
		t.Fatalf("expected the CreateUser insert, got %q", rec.sql)
	}
	args := rec.args
	if len(args) != 9 {
		t.Fatalf("CreateUser takes 9 arguments, got %d", len(args))
	}
	if got := *simpleProtocolText(t, args[0]); got != "ada@example.com" {
		t.Errorf("email = %q, want it lower-cased", got)
	}
	if hash := simpleProtocolText(t, args[2]); hash == nil || !strings.HasPrefix(*hash, "$2") {
		t.Errorf("password_hash should be a bcrypt hash, got %v", hash)
	}
	assertJSONArg(t, "preferences", args[createUserPreferencesArg])
	if got := *simpleProtocolText(t, args[7]); got != "email" {
		t.Errorf("provider = %q, want email", got)
	}
	if simpleProtocolText(t, args[8]) != nil {
		t.Error("google_sub should be NULL for email sign-up")
	}
}

type stubVerifier struct{}

func (stubVerifier) Verify(context.Context, string) (*usecase.GoogleIdentity, error) {
	return &usecase.GoogleIdentity{Subject: "google-1", Email: "grace@example.com", EmailVerified: true, Name: "Grace"}, nil
}

// lookupMissDB reports "no rows" for lookups and succeeds for the insert.
type lookupMissDB struct{ recordingDB }

func (r *lookupMissDB) QueryRow(ctx context.Context, sql string, args ...interface{}) pgx.Row {
	r.recordingDB.QueryRow(ctx, sql, args...)
	if strings.Contains(sql, "INSERT INTO users") {
		return createdRow{}
	}
	return noRow{}
}

func TestGoogleSignUp_SendsValidInsert(t *testing.T) {
	rec := &lookupMissDB{}
	jwtMgr := usecase.NewJWTManager("test-secret-key-123456789012345678", time.Minute, time.Hour)
	auth := usecase.NewAuthUsecase(NewUserRepository(db.New(rec)), jwtMgr, usecase.WithGoogleVerifier(stubVerifier{}))

	if _, err := auth.GoogleLogin(context.Background(), "id-token"); err != nil {
		t.Fatalf("GoogleLogin: %v", err)
	}
	args := rec.args
	if simpleProtocolText(t, args[2]) != nil {
		t.Error("password_hash should be NULL for a Google account")
	}
	assertJSONArg(t, "preferences", args[createUserPreferencesArg])
	if got := *simpleProtocolText(t, args[7]); got != string(domain.ProviderGoogle) {
		t.Errorf("provider = %q, want google", got)
	}
	if got := simpleProtocolText(t, args[8]); got == nil || *got != "google-1" {
		t.Errorf("google_sub = %v, want google-1", got)
	}
}

func TestEndFocusSession_SendsValidDistractionLog(t *testing.T) {
	rec := &recordingDB{row: createdRow{}}
	repo := NewFocusRepository(db.New(rec))

	if _, err := repo.EndSession(context.Background(), uuid.New(), uuid.New(), time.Now(), 1500, nil, true); err != nil {
		t.Fatalf("EndSession: %v", err)
	}
	assertJSONArg(t, "distraction_log", rec.args[4]) // $5
}

func TestUpdateProfile_SendsValidPreferences(t *testing.T) {
	rec := &recordingDB{row: createdRow{}}
	repo := NewUserRepository(db.New(rec))

	user := &domain.User{ID: uuid.New(), FullName: "Ada", Preferences: json.RawMessage(`{"week_starts":"monday"}`)}
	if err := repo.UpdateProfile(context.Background(), user); err != nil {
		t.Fatalf("UpdateProfile: %v", err)
	}
	assertJSONArg(t, "preferences", rec.args[3]) // $4
}

// Guards the helper above: raw bytes really are sent as bytea, so the checks
// would have caught the original bug.
func TestSimpleProtocolSendsBytesAsBytea(t *testing.T) {
	if got := *simpleProtocolText(t, []byte("{}")); got != `\x7b7d` {
		t.Fatalf("[]byte encoded as %q, expected the bytea form", got)
	}
	if got := *simpleProtocolText(t, "{}"); got != "{}" {
		t.Fatalf("string encoded as %q", got)
	}
}
