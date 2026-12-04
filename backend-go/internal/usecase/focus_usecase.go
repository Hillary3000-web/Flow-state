package usecase

import (
	"context"
	"encoding/json"
	"sort"
	"time"

	"github.com/flowstate/backend/internal/domain"
	"github.com/google/uuid"
)

// FocusUsecase defines business logic for focus sessions and stats.
type FocusUsecase interface {
	CreateSession(ctx context.Context, userID uuid.UUID, taskID *uuid.UUID, sessionType domain.SessionType, targetMinutes int) (*domain.FocusSession, error)
	GetSession(ctx context.Context, id, userID uuid.UUID) (*domain.FocusSession, error)
	EndSession(ctx context.Context, id, userID uuid.UUID, durationSeconds int, distractionLog json.RawMessage, isCompleted bool) (*domain.FocusSession, error)
	ListSessions(ctx context.Context, userID uuid.UUID, limit int) ([]*domain.FocusSession, error)
	GetStats(ctx context.Context, userID uuid.UUID) (*domain.FocusStats, error)
}

type focusUsecase struct {
	focusRepo domain.FocusRepository
}

// NewFocusUsecase constructs a FocusUsecase instance.
func NewFocusUsecase(focusRepo domain.FocusRepository) FocusUsecase {
	return &focusUsecase{focusRepo: focusRepo}
}

func (u *focusUsecase) CreateSession(ctx context.Context, userID uuid.UUID, taskID *uuid.UUID, sessionType domain.SessionType, targetMinutes int) (*domain.FocusSession, error) {
	if sessionType == "" {
		sessionType = domain.SessionTypePomodoro
	}
	if targetMinutes <= 0 {
		targetMinutes = 25
	}
	now := time.Now().UTC()
	session := &domain.FocusSession{
		ID:            uuid.New(),
		UserID:        userID,
		TaskID:        taskID,
		StartedAt:     now,
		SessionType:   sessionType,
		TargetMinutes: targetMinutes,
		IsCompleted:   false,
		CreatedAt:     now,
	}
	if err := u.focusRepo.Create(ctx, session); err != nil {
		return nil, err
	}
	return session, nil
}

func (u *focusUsecase) GetSession(ctx context.Context, id, userID uuid.UUID) (*domain.FocusSession, error) {
	return u.focusRepo.GetByID(ctx, id, userID)
}

func (u *focusUsecase) EndSession(ctx context.Context, id, userID uuid.UUID, durationSeconds int, distractionLog json.RawMessage, isCompleted bool) (*domain.FocusSession, error) {
	now := time.Now().UTC()
	return u.focusRepo.EndSession(ctx, id, userID, now, durationSeconds, distractionLog, isCompleted)
}

func (u *focusUsecase) ListSessions(ctx context.Context, userID uuid.UUID, limit int) ([]*domain.FocusSession, error) {
	if limit <= 0 {
		limit = 50
	}
	return u.focusRepo.ListByUserID(ctx, userID, limit)
}

func (u *focusUsecase) GetStats(ctx context.Context, userID uuid.UUID) (*domain.FocusStats, error) {
	today := domain.Today(ctx)
	todayStart := domain.StartOfDay(ctx, today)
	weekStart := domain.StartOfDay(ctx, today.AddDate(0, 0, -int(today.Weekday())))
	epochStart := time.Date(1970, 1, 1, 0, 0, 0, 0, time.UTC)

	todaySessions, todayMins, err := u.focusRepo.GetStats(ctx, userID, todayStart)
	if err != nil {
		return nil, err
	}
	weekSessions, weekMins, err := u.focusRepo.GetStats(ctx, userID, weekStart)
	if err != nil {
		return nil, err
	}
	allSessions, allMins, err := u.focusRepo.GetStats(ctx, userID, epochStart)
	if err != nil {
		return nil, err
	}
	dates, err := u.focusRepo.GetCompletedDates(ctx, userID)
	if err != nil {
		return nil, err
	}
	normalized := make([]time.Time, len(dates))
	for i, d := range dates {
		normalized[i] = domain.DateOf(d)
	}
	sort.Slice(normalized, func(i, j int) bool { return normalized[i].Before(normalized[j]) })
	streak, _ := domain.ComputeStreaks(normalized, today)

	return &domain.FocusStats{
		Today:             domain.FocusPeriodStats{Sessions: int(todaySessions), TotalMinutes: int(todayMins)},
		ThisWeek:          domain.FocusPeriodStats{Sessions: int(weekSessions), TotalMinutes: int(weekMins)},
		AllTime:           domain.FocusPeriodStats{Sessions: int(allSessions), TotalMinutes: int(allMins)},
		CurrentStreakDays: streak,
	}, nil
}
