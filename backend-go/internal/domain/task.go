package domain

import (
	"context"
	"time"

	"github.com/google/uuid"
)

// TaskPriority levels.
type TaskPriority string

const (
	PriorityP1 TaskPriority = "P1" // Urgent
	PriorityP2 TaskPriority = "P2" // High
	PriorityP3 TaskPriority = "P3" // Medium
	PriorityP4 TaskPriority = "P4" // Low
)

// EnergyLevel requirements.
type EnergyLevel string

const (
	EnergyLow    EnergyLevel = "low"
	EnergyMedium EnergyLevel = "medium"
	EnergyHigh   EnergyLevel = "high"
)

// TaskStatus states.
type TaskStatus string

const (
	TaskStatusTodo       TaskStatus = "todo"
	TaskStatusInProgress TaskStatus = "in_progress"
	TaskStatusDone       TaskStatus = "done"
	TaskStatusCancelled  TaskStatus = "cancelled"
)

// Task is the core actionable work item.
type Task struct {
	ID               uuid.UUID    `json:"id"`
	UserID           uuid.UUID    `json:"user_id"`
	Title            string       `json:"title"`
	Description      string       `json:"description"`
	Priority         TaskPriority `json:"priority"`
	EnergyLevel      EnergyLevel  `json:"energy_level"`
	Status           TaskStatus   `json:"status"`
	DueDate          *time.Time   `json:"due_date"`
	EstimatedMinutes *int         `json:"estimated_minutes"`
	ActualMinutes    *int         `json:"actual_minutes"`
	IsRecurring      bool         `json:"is_recurring"`
	RecurrenceRule   string       `json:"recurrence_rule"`
	SortOrder        int          `json:"sort_order"`
	CompletedAt      *time.Time   `json:"completed_at"`
	CreatedAt        time.Time    `json:"created_at"`
	UpdatedAt        time.Time    `json:"updated_at"`

	// Enriched fields
	CheckedToday    bool   `json:"checked_today"`
	CurrentStreak   int    `json:"current_streak"`
	LongestStreak   int    `json:"longest_streak"`
	CompletedDays7D []bool `json:"completed_days_7d,omitempty"`
}

// TaskFilter encapsulates query filters for listing tasks.
type TaskFilter struct {
	Status      *TaskStatus
	Priority    *TaskPriority
	EnergyLevel *EnergyLevel
	IsRecurring *bool
	Search      string
	Limit       int
	Offset      int
}

// TaskRepository defines persistence contracts for Tasks.
type TaskRepository interface {
	Create(ctx context.Context, task *Task) error
	GetByID(ctx context.Context, id uuid.UUID, userID uuid.UUID) (*Task, error)
	List(ctx context.Context, userID uuid.UUID, filter TaskFilter) ([]*Task, error)
	ListRecurring(ctx context.Context, userID uuid.UUID) ([]*Task, error)
	ListOverdue(ctx context.Context, userID uuid.UUID, before time.Time) ([]*Task, error)
	ListAtRisk(ctx context.Context, userID uuid.UUID, start time.Time, end time.Time) ([]*Task, error)
	Update(ctx context.Context, task *Task) error
	MarkComplete(ctx context.Context, id uuid.UUID, userID uuid.UUID, completedAt time.Time) (*Task, error)
	UpdateSortOrder(ctx context.Context, id uuid.UUID, userID uuid.UUID, sortOrder int) error
	Delete(ctx context.Context, id uuid.UUID, userID uuid.UUID) error
	// CompletedPerDay returns the number of tasks completed, keyed by date (YYYY-MM-DD) in the caller's timezone.
	CompletedPerDay(ctx context.Context, userID uuid.UUID, since time.Time) (map[string]int, error)
	// Counts summarises the user's one-off tasks; a task is overdue when it is open and due before today.
	Counts(ctx context.Context, userID uuid.UUID, today time.Time) (TaskCounts, error)
}

// TaskCounts summarises a user's one-off tasks (habits excluded).
type TaskCounts struct {
	Total      int
	Completed  int
	InProgress int
	Overdue    int
}

// MaxTaskPageSize is the most tasks a single list request returns; clients page with offset.
const MaxTaskPageSize = 200
