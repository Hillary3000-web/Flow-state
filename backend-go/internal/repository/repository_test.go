package repository

import (
	"context"
	"errors"
	"fmt"
	"testing"
	"time"

	"github.com/flowstate/backend/internal/domain"
	"github.com/flowstate/backend/internal/repository/db"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
)

// recordingDB is a db.DBTX that records the last statement and its arguments and
// answers every query with "no rows", so repositories can be checked without Postgres.
type recordingDB struct {
	sql  string
	args []interface{}
	row  pgx.Row // returned by QueryRow when set; defaults to "no rows"
}

func (r *recordingDB) Exec(_ context.Context, sql string, args ...interface{}) (pgconn.CommandTag, error) {
	r.sql, r.args = sql, args
	return pgconn.CommandTag{}, nil
}

func (r *recordingDB) Query(_ context.Context, sql string, args ...interface{}) (pgx.Rows, error) {
	r.sql, r.args = sql, args
	return nil, pgx.ErrNoRows
}

func (r *recordingDB) QueryRow(_ context.Context, sql string, args ...interface{}) pgx.Row {
	r.sql, r.args = sql, args
	if r.row != nil {
		return r.row
	}
	return noRow{}
}

type noRow struct{}

func (noRow) Scan(...interface{}) error { return pgx.ErrNoRows }

func TestMapDBError(t *testing.T) {
	pg := func(code string) error { return fmt.Errorf("wrapped: %w", &pgconn.PgError{Code: code}) }
	cases := []struct {
		name string
		in   error
		want error
	}{
		{"nil", nil, nil},
		{"no rows", pgx.ErrNoRows, domain.ErrNotFound},
		{"unique violation", pg("23505"), domain.ErrConflict},
		{"foreign key", pg("23503"), domain.ErrInvalidInput},
		{"check violation", pg("23514"), domain.ErrInvalidInput},
		{"value too long", pg("22001"), domain.ErrInvalidInput},
		{"invalid text", pg("22P02"), domain.ErrInvalidInput},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			if got := mapDBError(tc.in); !errors.Is(got, tc.want) && got != tc.want {
				t.Errorf("mapDBError(%v) = %v, want %v", tc.in, got, tc.want)
			}
		})
	}

	other := errors.New("boom")
	if got := mapDBError(other); got != other {
		t.Errorf("unknown errors should pass through unchanged, got %v", got)
	}
}

func TestTaskRepository_UpdateWritesNullDueDate(t *testing.T) {
	rec := &recordingDB{}
	repo := NewTaskRepository(db.New(rec))
	task := &domain.Task{ID: uuid.New(), UserID: uuid.New(), Title: "x", DueDate: nil}

	_ = repo.Update(context.Background(), task)

	// $7 is due_date; it must reach the database as NULL so the column is cleared.
	if got := rec.args[6]; got != (*time.Time)(nil) {
		t.Errorf("due_date argument = %#v, want a nil *time.Time", got)
	}
}

func TestUserRepository_UpdateProfileWritesEmptyFullName(t *testing.T) {
	rec := &recordingDB{}
	repo := NewUserRepository(db.New(rec))

	_ = repo.UpdateProfile(context.Background(), &domain.User{ID: uuid.New(), FullName: ""})

	name, ok := rec.args[0].(*string)
	if !ok || name == nil || *name != "" {
		t.Errorf("full_name argument = %#v, want a pointer to an empty string", rec.args[0])
	}
}

func TestPerDayQueriesUseCallerTimezone(t *testing.T) {
	loc, err := time.LoadLocation("America/New_York")
	if err != nil {
		t.Skip("timezone database unavailable")
	}
	ctx := domain.WithLocation(context.Background(), loc)
	userID := uuid.New()

	rec := &recordingDB{}
	_, _ = NewTaskRepository(db.New(rec)).CompletedPerDay(ctx, userID, time.Now())
	if rec.args[2] != "America/New_York" {
		t.Errorf("tasks per-day tz = %v", rec.args[2])
	}

	rec = &recordingDB{}
	_, _ = NewFocusRepository(db.New(rec)).MinutesPerDay(ctx, userID, time.Now())
	if rec.args[2] != "America/New_York" {
		t.Errorf("focus per-day tz = %v", rec.args[2])
	}

	rec = &recordingDB{}
	_, _ = NewFocusRepository(db.New(rec)).GetCompletedDates(ctx, userID)
	if rec.args[1] != "America/New_York" {
		t.Errorf("focus dates tz = %v", rec.args[1])
	}
}
