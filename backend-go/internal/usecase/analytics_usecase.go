package usecase

import (
	"context"

	"github.com/flowstate/backend/internal/domain"
	"github.com/google/uuid"
)

// AnalyticsOverview represents high-level metrics for the dashboard.
type AnalyticsOverview struct {
	CompletedTasks    int   `json:"completed"`
	InProgressTasks   int   `json:"in_progress"`
	OverdueTasks      int   `json:"overdue"`
	TodayFocusMinutes int64 `json:"today_focus_minutes"`
	TotalTasks        int   `json:"total_tasks"`
}

// TrendItem represents completion and focus minutes for a single day.
type TrendItem struct {
	Date         string `json:"date"`
	Completed    int    `json:"completed"`
	FocusMinutes int    `json:"focus_minutes"`
}

// AnalyticsUsecase defines business logic for metrics, trends, and charts.
type AnalyticsUsecase interface {
	GetOverview(ctx context.Context, userID uuid.UUID) (*AnalyticsOverview, error)
	GetTrends(ctx context.Context, userID uuid.UUID, days int) ([]TrendItem, error)
}

type analyticsUsecase struct {
	taskRepo  domain.TaskRepository
	focusRepo domain.FocusRepository
}

// NewAnalyticsUsecase constructs an AnalyticsUsecase instance.
func NewAnalyticsUsecase(
	taskRepo domain.TaskRepository,
	focusRepo domain.FocusRepository,
) AnalyticsUsecase {
	return &analyticsUsecase{
		taskRepo:  taskRepo,
		focusRepo: focusRepo,
	}
}

func (u *analyticsUsecase) GetOverview(ctx context.Context, userID uuid.UUID) (*AnalyticsOverview, error) {
	today := domain.Today(ctx)

	counts, err := u.taskRepo.Counts(ctx, userID, today)
	if err != nil {
		return nil, err
	}
	_, todayFocusMins, err := u.focusRepo.GetStats(ctx, userID, domain.StartOfDay(ctx, today))
	if err != nil {
		return nil, err
	}

	return &AnalyticsOverview{
		CompletedTasks:    counts.Completed,
		InProgressTasks:   counts.InProgress,
		OverdueTasks:      counts.Overdue,
		TodayFocusMinutes: todayFocusMins,
		TotalTasks:        counts.Total,
	}, nil
}

// MaxTrendDays caps the trends window.
const MaxTrendDays = 365

func (u *analyticsUsecase) GetTrends(ctx context.Context, userID uuid.UUID, days int) ([]TrendItem, error) {
	if days <= 0 {
		days = 14
	}
	if days > MaxTrendDays {
		days = MaxTrendDays
	}
	today := domain.Today(ctx)
	start := today.AddDate(0, 0, -(days - 1))
	since := domain.StartOfDay(ctx, start)

	completed, err := u.taskRepo.CompletedPerDay(ctx, userID, since)
	if err != nil {
		return nil, err
	}
	focusMinutes, err := u.focusRepo.MinutesPerDay(ctx, userID, since)
	if err != nil {
		return nil, err
	}

	trends := make([]TrendItem, days)
	for i := range trends {
		key := start.AddDate(0, 0, i).Format("2006-01-02")
		trends[i] = TrendItem{
			Date:         key,
			Completed:    completed[key],
			FocusMinutes: focusMinutes[key],
		}
	}
	return trends, nil
}
