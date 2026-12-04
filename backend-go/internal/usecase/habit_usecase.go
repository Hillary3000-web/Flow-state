package usecase

import (
	"context"
	"errors"
	"math"
	"sort"
	"strings"
	"time"

	"github.com/flowstate/backend/internal/domain"
	"github.com/google/uuid"
)

// CreateHabitInput represents payload for creating a recurring task habit.
type CreateHabitInput struct {
	UserID         uuid.UUID           `json:"user_id"`
	Title          string              `json:"title"`
	Description    string              `json:"description"`
	Priority       domain.TaskPriority `json:"priority"`
	EnergyLevel    domain.EnergyLevel  `json:"energy_level"`
	RecurrenceRule string              `json:"recurrence_rule"`
}

// HabitUsecase defines habit and streak business logic.
type HabitUsecase interface {
	CreateHabit(ctx context.Context, in CreateHabitInput) (*domain.Task, error)
	ListHabits(ctx context.Context, userID uuid.UUID) ([]*domain.Task, error)
	CheckinHabit(ctx context.Context, userID uuid.UUID, taskID uuid.UUID, checkinDate time.Time) (*domain.HabitStreak, error)
	GetStreakHistory(ctx context.Context, userID uuid.UUID, taskID uuid.UUID, limit int) ([]*domain.HabitStreak, error)
	GetHabitProgress(ctx context.Context, userID uuid.UUID) ([]*domain.HabitProgress, error)
	CreateDailyCheckin(ctx context.Context, userID uuid.UUID, date time.Time, energyLevel int, reflection string, tasksPlanned int, tasksCompleted int) (*domain.DailyCheckin, error)
	GetDailyCheckin(ctx context.Context, userID uuid.UUID, date time.Time) (*domain.DailyCheckin, error)
	ListDailyCheckins(ctx context.Context, userID uuid.UUID, limit int) ([]*domain.DailyCheckin, error)
	DeleteHabit(ctx context.Context, userID uuid.UUID, taskID uuid.UUID) error
}

type habitUsecase struct {
	habitRepo domain.HabitRepository
	taskRepo  domain.TaskRepository
}

// NewHabitUsecase constructs a HabitUsecase instance.
func NewHabitUsecase(habitRepo domain.HabitRepository, taskRepo domain.TaskRepository) HabitUsecase {
	return &habitUsecase{
		habitRepo: habitRepo,
		taskRepo:  taskRepo,
	}
}

func (u *habitUsecase) CreateHabit(ctx context.Context, in CreateHabitInput) (*domain.Task, error) {
	in.Title = strings.TrimSpace(in.Title)
	if in.Title == "" {
		return nil, domain.ErrInvalidInput
	}
	recurrence := in.RecurrenceRule
	if recurrence == "" {
		recurrence = "daily"
	}
	priority := in.Priority
	if priority == "" {
		priority = domain.PriorityP3
	}
	energy := in.EnergyLevel
	if energy == "" {
		energy = domain.EnergyMedium
	}

	task := &domain.Task{
		UserID:         in.UserID,
		Title:          in.Title,
		Description:    in.Description,
		Priority:       priority,
		EnergyLevel:    energy,
		Status:         domain.TaskStatusTodo,
		IsRecurring:    true,
		RecurrenceRule: recurrence,
	}

	if err := u.taskRepo.Create(ctx, task); err != nil {
		return nil, err
	}
	return task, nil
}

func (u *habitUsecase) ListHabits(ctx context.Context, userID uuid.UUID) ([]*domain.Task, error) {
	habits, err := u.taskRepo.ListRecurring(ctx, userID)
	if err != nil {
		return nil, err
	}
	completed, err := u.habitRepo.CompletedDates(ctx, userID)
	if err != nil {
		return nil, err
	}

	today := domain.Today(ctx)
	for _, h := range habits {
		dates := completed[h.ID]
		h.CurrentStreak, h.LongestStreak = domain.ComputeStreaks(dates, today)

		done := make(map[time.Time]bool, len(dates))
		for _, d := range dates {
			done[d] = true
		}
		h.CheckedToday = done[today]
		h.CompletedDays7D = make([]bool, 7)
		for i := range h.CompletedDays7D {
			h.CompletedDays7D[i] = done[today.AddDate(0, 0, i-6)]
		}
	}
	return habits, nil
}

// CheckinHabit toggles whether the habit was done on the given date (today when zero)
// and returns the resulting streak, recomputed from the full completion history.
func (u *habitUsecase) CheckinHabit(ctx context.Context, userID uuid.UUID, taskID uuid.UUID, checkinDate time.Time) (*domain.HabitStreak, error) {
	task, err := u.taskRepo.GetByID(ctx, taskID, userID)
	if err != nil {
		if errors.Is(err, domain.ErrNotFound) {
			return nil, domain.ErrHabitNotFound
		}
		return nil, err
	}
	if !task.IsRecurring {
		return nil, domain.ErrHabitNotFound
	}

	today := domain.Today(ctx)
	date := today
	if !checkinDate.IsZero() {
		date = domain.DateOf(checkinDate)
	}
	if date.After(today) {
		return nil, domain.ErrInvalidInput
	}

	completed, err := u.habitRepo.CompletedDates(ctx, userID)
	if err != nil {
		return nil, err
	}
	dates := completed[taskID]
	wasDone := false
	kept := make([]time.Time, 0, len(dates)+1)
	for _, d := range dates {
		if d.Equal(date) {
			wasDone = true
			continue
		}
		kept = append(kept, d)
	}
	if !wasDone {
		kept = append(kept, date)
		sort.Slice(kept, func(i, j int) bool { return kept[i].Before(kept[j]) })
	}

	current, longest := domain.ComputeStreaks(kept, today)
	record := &domain.HabitStreak{
		UserID:         userID,
		TaskID:         taskID,
		StreakDate:     date,
		CurrentStreak:  current,
		LongestStreak:  longest,
		CompletedToday: !wasDone,
	}
	if err := u.habitRepo.UpsertStreak(ctx, record); err != nil {
		return nil, err
	}
	record.TaskTitle = task.Title
	return record, nil
}

func (u *habitUsecase) GetStreakHistory(ctx context.Context, userID uuid.UUID, taskID uuid.UUID, limit int) ([]*domain.HabitStreak, error) {
	if limit <= 0 {
		limit = 30
	}
	return u.habitRepo.ListStreaksByTask(ctx, userID, taskID, limit)
}

// progressWindowDays is the window GetHabitProgress reports on, including today.
const progressWindowDays = 30

func (u *habitUsecase) GetHabitProgress(ctx context.Context, userID uuid.UUID) ([]*domain.HabitProgress, error) {
	habits, err := u.taskRepo.ListRecurring(ctx, userID)
	if err != nil {
		return nil, err
	}
	completed, err := u.habitRepo.CompletedDates(ctx, userID)
	if err != nil {
		return nil, err
	}

	today := domain.Today(ctx)
	windowStart := today.AddDate(0, 0, -(progressWindowDays - 1))

	progressList := make([]*domain.HabitProgress, 0, len(habits))
	for _, h := range habits {
		dates := completed[h.ID]
		inWindow := 0
		for _, d := range dates {
			if !d.Before(windowStart) && !d.After(today) {
				inWindow++
			}
		}
		current, longest := domain.ComputeStreaks(dates, today)
		progressList = append(progressList, &domain.HabitProgress{
			TaskID:         h.ID,
			Title:          h.Title,
			CompletedDays:  inWindow,
			TotalDays:      progressWindowDays,
			CompletionRate: math.Round(float64(inWindow)/progressWindowDays*1000) / 10,
			CurrentStreak:  current,
			LongestStreak:  longest,
		})
	}
	return progressList, nil
}

func (u *habitUsecase) CreateDailyCheckin(ctx context.Context, userID uuid.UUID, date time.Time, energyLevel int, reflection string, tasksPlanned int, tasksCompleted int) (*domain.DailyCheckin, error) {
	if energyLevel < 1 || energyLevel > 5 {
		return nil, domain.ErrInvalidInput
	}
	normalizedDate := domain.DateOf(date)

	checkin := &domain.DailyCheckin{
		UserID:         userID,
		CheckinDate:    normalizedDate,
		EnergyLevel:    energyLevel,
		Reflection:     reflection,
		TasksPlanned:   tasksPlanned,
		TasksCompleted: tasksCompleted,
	}

	if err := u.habitRepo.CreateDailyCheckin(ctx, checkin); err != nil {
		if errors.Is(err, domain.ErrConflict) {
			return nil, domain.ErrCheckinAlreadyExists
		}
		return nil, err
	}
	return checkin, nil
}

func (u *habitUsecase) GetDailyCheckin(ctx context.Context, userID uuid.UUID, date time.Time) (*domain.DailyCheckin, error) {
	normalizedDate := domain.DateOf(date)
	checkin, err := u.habitRepo.GetDailyCheckinByDate(ctx, userID, normalizedDate)
	if err != nil {
		if errors.Is(err, domain.ErrNotFound) {
			return nil, domain.ErrNotFound
		}
		return nil, err
	}
	return checkin, nil
}

func (u *habitUsecase) ListDailyCheckins(ctx context.Context, userID uuid.UUID, limit int) ([]*domain.DailyCheckin, error) {
	if limit <= 0 {
		limit = 30
	}
	return u.habitRepo.ListDailyCheckins(ctx, userID, limit)
}

func (u *habitUsecase) DeleteHabit(ctx context.Context, userID uuid.UUID, taskID uuid.UUID) error {
	task, err := u.taskRepo.GetByID(ctx, taskID, userID)
	if err != nil {
		if errors.Is(err, domain.ErrNotFound) {
			return domain.ErrHabitNotFound
		}
		return err
	}
	if !task.IsRecurring {
		return domain.ErrHabitNotFound
	}
	return u.taskRepo.Delete(ctx, taskID, userID)
}
