package repository

import (
	"context"
	"time"

	"github.com/flowstate/backend/internal/domain"
	"github.com/flowstate/backend/internal/repository/db"
	"github.com/google/uuid"
)

type taskRepository struct {
	q *db.Queries
}

// NewTaskRepository creates a TaskRepository backed by SQLC.
func NewTaskRepository(q *db.Queries) domain.TaskRepository {
	return &taskRepository{q: q}
}

func (r *taskRepository) Create(ctx context.Context, t *domain.Task) error {
	var estMin *int32
	if t.EstimatedMinutes != nil {
		v := int32(*t.EstimatedMinutes)
		estMin = &v
	}
	var actMin *int32
	if t.ActualMinutes != nil {
		v := int32(*t.ActualMinutes)
		actMin = &v
	}
	priority := string(t.Priority)
	if priority == "" {
		priority = "P3"
	}
	energy := string(t.EnergyLevel)
	if energy == "" {
		energy = "medium"
	}
	status := string(t.Status)
	if status == "" {
		status = "todo"
	}

	created, err := r.q.CreateTask(ctx, db.CreateTaskParams{
		UserID:           t.UserID,
		Title:            t.Title,
		Description:      t.Description,
		Priority:         priority,
		EnergyLevel:      energy,
		Status:           status,
		DueDate:          t.DueDate,
		EstimatedMinutes: estMin,
		ActualMinutes:    actMin,
		IsRecurring:      t.IsRecurring,
		RecurrenceRule:   t.RecurrenceRule,
		SortOrder:        int32(t.SortOrder),
	})
	if err != nil {
		return mapDBError(err)
	}

	*t = *mapDBTaskToDomain(&created)
	return nil
}

func (r *taskRepository) GetByID(ctx context.Context, id uuid.UUID, userID uuid.UUID) (*domain.Task, error) {
	t, err := r.q.GetTaskByID(ctx, id, userID)
	if err != nil {
		return nil, mapDBError(err)
	}
	domTask := mapDBTaskToDomain(&t)

	return domTask, nil
}

func (r *taskRepository) List(ctx context.Context, userID uuid.UUID, f domain.TaskFilter) ([]*domain.Task, error) {
	var status *string
	if f.Status != nil {
		s := string(*f.Status)
		status = &s
	}
	var priority *string
	if f.Priority != nil {
		p := string(*f.Priority)
		priority = &p
	}
	var energy *string
	if f.EnergyLevel != nil {
		e := string(*f.EnergyLevel)
		energy = &e
	}
	var search *string
	if f.Search != "" {
		search = &f.Search
	}
	limit := int32(f.Limit)
	if limit <= 0 || limit > domain.MaxTaskPageSize {
		limit = domain.MaxTaskPageSize
	}
	offset := int32(f.Offset)

	items, err := r.q.ListTasks(ctx, db.ListTasksParams{
		UserID:      userID,
		Status:      status,
		Priority:    priority,
		EnergyLevel: energy,
		IsRecurring: f.IsRecurring,
		Search:      search,
		LimitCount:  limit,
		OffsetCount: offset,
	})
	if err != nil {
		return nil, mapDBError(err)
	}

	result := make([]*domain.Task, len(items))
	for i := range items {
		result[i] = mapDBTaskToDomain(&items[i])
	}
	return result, nil
}

func (r *taskRepository) ListRecurring(ctx context.Context, userID uuid.UUID) ([]*domain.Task, error) {
	items, err := r.q.ListRecurringTasksByUserID(ctx, userID)
	if err != nil {
		return nil, mapDBError(err)
	}
	result := make([]*domain.Task, len(items))
	for i := range items {
		result[i] = mapDBTaskToDomain(&items[i])
	}
	return result, nil
}

func (r *taskRepository) ListOverdue(ctx context.Context, userID uuid.UUID, before time.Time) ([]*domain.Task, error) {
	items, err := r.q.ListOverdueTasks(ctx, db.ListOverdueTasksParams{
		UserID:  userID,
		DueDate: before,
	})
	if err != nil {
		return nil, mapDBError(err)
	}
	result := make([]*domain.Task, len(items))
	for i := range items {
		result[i] = mapDBTaskToDomain(&items[i])
	}
	return result, nil
}

func (r *taskRepository) ListAtRisk(ctx context.Context, userID uuid.UUID, start time.Time, end time.Time) ([]*domain.Task, error) {
	items, err := r.q.ListAtRiskTasks(ctx, db.ListAtRiskTasksParams{
		UserID:    userID,
		DueDate:   start,
		DueDate_2: end,
	})
	if err != nil {
		return nil, mapDBError(err)
	}
	result := make([]*domain.Task, len(items))
	for i := range items {
		result[i] = mapDBTaskToDomain(&items[i])
	}
	return result, nil
}

func (r *taskRepository) Update(ctx context.Context, t *domain.Task) error {
	var priority *string
	if t.Priority != "" {
		p := string(t.Priority)
		priority = &p
	}
	var energy *string
	if t.EnergyLevel != "" {
		e := string(t.EnergyLevel)
		energy = &e
	}
	var status *string
	if t.Status != "" {
		s := string(t.Status)
		status = &s
	}
	var estMin *int32
	if t.EstimatedMinutes != nil {
		v := int32(*t.EstimatedMinutes)
		estMin = &v
	}
	var actMin *int32
	if t.ActualMinutes != nil {
		v := int32(*t.ActualMinutes)
		actMin = &v
	}
	sortOrder := int32(t.SortOrder)

	updated, err := r.q.UpdateTask(ctx, db.UpdateTaskParams{
		Title:            &t.Title,
		Description:      &t.Description,
		Priority:         priority,
		EnergyLevel:      energy,
		Status:           status,
		DueDate:          t.DueDate,
		EstimatedMinutes: estMin,
		ActualMinutes:    actMin,
		IsRecurring:      &t.IsRecurring,
		RecurrenceRule:   &t.RecurrenceRule,
		SortOrder:        &sortOrder,
		CompletedAt:      t.CompletedAt,
		ID:               t.ID,
		UserID:           t.UserID,
	})
	if err != nil {
		return mapDBError(err)
	}

	*t = *mapDBTaskToDomain(&updated)
	return nil
}

func (r *taskRepository) MarkComplete(ctx context.Context, id uuid.UUID, userID uuid.UUID, completedAt time.Time) (*domain.Task, error) {
	updated, err := r.q.MarkTaskComplete(ctx, db.MarkTaskCompleteParams{
		ID:          id,
		UserID:      userID,
		CompletedAt: completedAt,
	})
	if err != nil {
		return nil, mapDBError(err)
	}
	return mapDBTaskToDomain(&updated), nil
}

func (r *taskRepository) UpdateSortOrder(ctx context.Context, id uuid.UUID, userID uuid.UUID, sortOrder int) error {
	err := r.q.UpdateTaskSortOrder(ctx, db.UpdateTaskSortOrderParams{
		ID:        id,
		UserID:    userID,
		SortOrder: int32(sortOrder),
	})
	return mapDBError(err)
}

func (r *taskRepository) Delete(ctx context.Context, id uuid.UUID, userID uuid.UUID) error {
	err := r.q.DeleteTask(ctx, id, userID)
	return mapDBError(err)
}

func (r *taskRepository) CompletedPerDay(ctx context.Context, userID uuid.UUID, since time.Time) (map[string]int, error) {
	rows, err := r.q.GetDailyCompletedTaskCounts(ctx, db.GetDailyCompletedTaskCountsParams{UserID: userID, Since: since, Tz: domain.LocationFrom(ctx).String()})
	if err != nil {
		return nil, mapDBError(err)
	}
	result := make(map[string]int, len(rows))
	for _, row := range rows {
		result[row.Day.Format("2006-01-02")] = int(row.Completed)
	}
	return result, nil
}

func (r *taskRepository) Counts(ctx context.Context, userID uuid.UUID, today time.Time) (domain.TaskCounts, error) {
	row, err := r.q.GetTaskCounts(ctx, db.GetTaskCountsParams{UserID: userID, DueDate: &today})
	if err != nil {
		return domain.TaskCounts{}, mapDBError(err)
	}
	return domain.TaskCounts{
		Total:      int(row.Total),
		Completed:  int(row.Completed),
		InProgress: int(row.InProgress),
		Overdue:    int(row.Overdue),
	}, nil
}
