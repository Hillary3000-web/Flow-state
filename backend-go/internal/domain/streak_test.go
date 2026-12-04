package domain

import (
	"testing"
	"time"
)

func day(offset int) time.Time {
	return time.Date(2026, 3, 10, 0, 0, 0, 0, time.UTC).AddDate(0, 0, offset)
}

func TestComputeStreaks(t *testing.T) {
	today := day(0)
	cases := []struct {
		name             string
		dates            []time.Time
		current, longest int
	}{
		{"no history", nil, 0, 0},
		{"done today only", []time.Time{day(0)}, 1, 1},
		{"run ending today", []time.Time{day(-2), day(-1), day(0)}, 3, 3},
		{"run ending yesterday stays alive", []time.Time{day(-2), day(-1)}, 2, 2},
		{"gap breaks current streak", []time.Time{day(-5), day(-4), day(-3), day(-1), day(0)}, 2, 3},
		{"stale run is not current", []time.Time{day(-6), day(-5), day(-4)}, 0, 3},
		{"duplicates and future dates ignored", []time.Time{day(-1), day(-1), day(0), day(2)}, 2, 2},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			current, longest := ComputeStreaks(tc.dates, today)
			if current != tc.current || longest != tc.longest {
				t.Errorf("got current=%d longest=%d, want current=%d longest=%d", current, longest, tc.current, tc.longest)
			}
		})
	}
}

func TestComputeStreaks_UncheckingDoesNotInflateLongest(t *testing.T) {
	today := day(0)
	history := []time.Time{day(-2), day(-1)}
	withToday := append(append([]time.Time{}, history...), today)

	_, longestChecked := ComputeStreaks(withToday, today)
	current, longest := ComputeStreaks(history, today) // today unchecked again
	if longestChecked != 3 || longest != 2 || current != 2 {
		t.Errorf("after uncheck got current=%d longest=%d (checked longest=%d)", current, longest, longestChecked)
	}
}
