package domain

import "time"

// ComputeStreaks derives a habit's streaks from the dates it was completed.
//
// dates must be ascending calendar dates (midnight UTC); duplicates and dates after
// today are ignored. The current streak counts consecutive days ending today, or
// ending yesterday when today isn't done yet, so a streak isn't shown as broken
// before the day is over.
func ComputeStreaks(dates []time.Time, today time.Time) (current, longest int) {
	run := 0
	var prev time.Time
	for _, d := range dates {
		if d.After(today) || (!prev.IsZero() && !d.After(prev)) {
			continue
		}
		if !prev.IsZero() && d.Equal(prev.AddDate(0, 0, 1)) {
			run++
		} else {
			run = 1
		}
		if run > longest {
			longest = run
		}
		prev = d
	}
	if !prev.IsZero() && (prev.Equal(today) || prev.Equal(today.AddDate(0, 0, -1))) {
		current = run
	}
	return current, longest
}
