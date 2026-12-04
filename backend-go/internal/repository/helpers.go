package repository

import (
	"encoding/json"
	"errors"
	"log"

	"github.com/flowstate/backend/internal/domain"
	"github.com/flowstate/backend/internal/repository/db"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
)

// mapDBError maps database/pgx errors into standard domain errors.
func mapDBError(err error) error {
	if err == nil {
		return nil
	}
	if errors.Is(err, pgx.ErrNoRows) {
		return domain.ErrNotFound
	}
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) {
		switch pgErr.Code {
		case "23505": // unique_violation
			return domain.ErrConflict
		case "23503": // foreign_key_violation
			return domain.ErrInvalidInput
		case "23514", // check_violation
			"23502", // not_null_violation
			"22001", // string_data_right_truncation (value too long for column)
			"22003", // numeric_value_out_of_range
			"22007", // invalid_datetime_format
			"22008", // datetime_field_overflow
			"22P02": // invalid_text_representation
			// Logged so a rejected query shows its real cause in the server logs.
			log.Printf("database rejected input: SQLSTATE %s: %s", pgErr.Code, pgErr.Message)
			return domain.ErrInvalidInput
		}
	}
	return err
}

func mapDBUserToDomain(u *db.User) *domain.User {
	if u == nil {
		return nil
	}
	pref := []byte(u.Preferences)
	if len(pref) == 0 {
		pref = []byte("{}")
	}
	var hash, sub string
	if u.PasswordHash != nil {
		hash = *u.PasswordHash
	}
	if u.GoogleSub != nil {
		sub = *u.GoogleSub
	}
	provider := domain.AuthProvider(u.Provider)
	if provider == "" {
		provider = domain.ProviderEmail
	}
	return &domain.User{
		ID:           u.ID,
		Email:        u.Email,
		Username:     u.Username,
		PasswordHash: hash,
		HasPassword:  hash != "",
		Provider:     provider,
		GoogleSub:    sub,
		FullName:     u.FullName,
		Avatar:       u.Avatar,
		Timezone:     u.Timezone,
		Theme:        domain.Theme(u.Theme),
		Preferences:  json.RawMessage(pref),
		CreatedAt:    u.CreatedAt,
		UpdatedAt:    u.UpdatedAt,
	}
}

func mapDBTaskToDomain(t *db.Task) *domain.Task {
	if t == nil {
		return nil
	}
	var estMin *int
	if t.EstimatedMinutes != nil {
		val := int(*t.EstimatedMinutes)
		estMin = &val
	}
	var actMin *int
	if t.ActualMinutes != nil {
		val := int(*t.ActualMinutes)
		actMin = &val
	}
	return &domain.Task{
		ID:               t.ID,
		UserID:           t.UserID,
		Title:            t.Title,
		Description:      t.Description,
		Priority:         domain.TaskPriority(t.Priority),
		EnergyLevel:      domain.EnergyLevel(t.EnergyLevel),
		Status:           domain.TaskStatus(t.Status),
		DueDate:          t.DueDate,
		EstimatedMinutes: estMin,
		ActualMinutes:    actMin,
		IsRecurring:      t.IsRecurring,
		RecurrenceRule:   t.RecurrenceRule,
		SortOrder:        int(t.SortOrder),
		CompletedAt:      t.CompletedAt,
		CreatedAt:        t.CreatedAt,
		UpdatedAt:        t.UpdatedAt,
	}
}

func mapDBHabitStreakToDomain(h *db.HabitStreak) *domain.HabitStreak {
	if h == nil {
		return nil
	}
	return &domain.HabitStreak{
		ID:             h.ID,
		UserID:         h.UserID,
		TaskID:         h.TaskID,
		StreakDate:     h.StreakDate,
		CurrentStreak:  int(h.CurrentStreak),
		LongestStreak:  int(h.LongestStreak),
		CompletedToday: h.CompletedToday,
		CreatedAt:      h.CreatedAt,
		UpdatedAt:      h.UpdatedAt,
	}
}

func mapDBDailyCheckinToDomain(d *db.DailyCheckin) *domain.DailyCheckin {
	if d == nil {
		return nil
	}
	return &domain.DailyCheckin{
		ID:             d.ID,
		UserID:         d.UserID,
		CheckinDate:    d.CheckinDate,
		EnergyLevel:    int(d.EnergyLevel),
		Reflection:     d.Reflection,
		TasksPlanned:   int(d.TasksPlanned),
		TasksCompleted: int(d.TasksCompleted),
		CreatedAt:      d.CreatedAt,
		UpdatedAt:      d.UpdatedAt,
	}
}

func mapDBFocusSessionToDomain(f *db.FocusSession) *domain.FocusSession {
	if f == nil {
		return nil
	}
	log := f.DistractionLog
	if len(log) == 0 {
		log = "[]"
	}
	return &domain.FocusSession{
		ID:              f.ID,
		UserID:          f.UserID,
		TaskID:          f.TaskID,
		StartedAt:       f.StartedAt,
		EndedAt:         f.EndedAt,
		DurationSeconds: int(f.DurationSeconds),
		SessionType:     domain.SessionType(f.SessionType),
		TargetMinutes:   int(f.TargetMinutes),
		DistractionLog:  json.RawMessage(log),
		IsCompleted:     f.IsCompleted,
		CreatedAt:       f.CreatedAt,
		UpdatedAt:       f.UpdatedAt,
	}
}
