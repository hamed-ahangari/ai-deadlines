import { useState, useMemo } from "react";
import { Tag, X, Plus } from "lucide-react";
import { format, isSameDay, addDays } from "date-fns";
import type { DayProps } from "react-day-picker";
import conferencesData from "@/utils/conferenceLoader";
import type { Conference, Deadline } from "@/types/conference";
import { parseCalendarDate, parseDeadlineToUtc } from "@/utils/dateUtils";
import { getLocationString } from "@/utils/conferenceUtils";
import { getAllDeadlines } from "@/utils/deadlineUtils";
import { Calendar } from "@/components/ui/calendar";
import Header from "@/components/Header";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

const CATEGORY_PALETTE = [
  "bg-purple-500",
  "bg-orange-500",
  "bg-blue-500",
  "bg-green-500",
  "bg-cyan-500",
  "bg-teal-500",
  "bg-pink-500",
  "bg-yellow-500",
  "bg-amber-500",
  "bg-indigo-500",
  "bg-rose-500",
  "bg-emerald-500",
];

const SPECIAL_TAG_LABELS: Record<string, string> = {
  "natural-language-processing": "NLP",
};

function formatTagLabel(tag: string): string {
  if (SPECIAL_TAG_LABELS[tag]) return SPECIAL_TAG_LABELS[tag];
  return tag
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

interface DeadlineEvent {
  conf: Conference;
  deadline: Deadline;
  deadlineDate: Date;
}

interface ConferenceSpanEvent {
  conf: Conference;
  startDate: Date;
  endDate: Date | null;
  color: string;
}

interface DayEvents {
  deadlines: DeadlineEvent[];
  conferences: ConferenceSpanEvent[];
}

interface SelectedDayState {
  date: Date | null;
  events: DayEvents;
}

const EMPTY_DAY_EVENTS: DayEvents = { deadlines: [], conferences: [] };

const CalendarPage = () => {
  const categories = useMemo(() => {
    const tagCounts = new Map<string, number>();
    for (const conf of conferencesData) {
      if (Array.isArray(conf.tags)) {
        for (const tag of conf.tags) {
          tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
        }
      }
    }

    return Array.from(tagCounts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([id], index) => ({
        id,
        label: formatTagLabel(id),
        color: CATEGORY_PALETTE[index % CATEGORY_PALETTE.length],
      }));
  }, []);

  const categoryColorMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c.color])),
    [categories]
  );

  const [selectedDate, setSelectedDate] = useState<Date | undefined>(new Date());
  const [isYearView, setIsYearView] = useState(true);
  const [currentMonth, setCurrentMonth] = useState<Date>(new Date());
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedDayEvents, setSelectedDayEvents] = useState<SelectedDayState>({
    date: null,
    events: EMPTY_DAY_EVENTS,
  });
  const [selectedCategories, setSelectedCategories] = useState<Set<string>>(
    () => new Set(categories.map((c) => c.id))
  );
  const [showDeadlines, setShowDeadlines] = useState(true);
  const [currentYear, setCurrentYear] = useState(new Date().getFullYear());

  const { dayIndex, searchResults } = useMemo(() => {
    const index = new Map<string, DayEvents>();
    const query = searchQuery.trim().toLowerCase();
    const matchedConferences: Array<{
      conf: Conference;
      primaryDate: Date;
      submissionDeadline: DeadlineEvent | null;
    }> = [];

    const ensureBucket = (key: string): DayEvents => {
      let bucket = index.get(key);
      if (!bucket) {
        bucket = { deadlines: [], conferences: [] };
        index.set(key, bucket);
      }
      return bucket;
    };

    for (const conf of conferencesData) {
      const matchesSearch =
        query === "" ||
        conf.title.toLowerCase().includes(query) ||
        (conf.full_name?.toLowerCase().includes(query) ?? false);

      if (!matchesSearch) continue;

      const confTags = Array.isArray(conf.tags) ? conf.tags : [];
      const matchingTag = confTags.find((tag) => selectedCategories.has(tag));
      const matchesCategory =
        selectedCategories.size === 0 ? false : matchingTag !== undefined;

      const submissionDeadlines = getAllDeadlines(conf)
        .filter((d) => d.type === "submission")
        .map((deadline) => {
          const deadlineDate = parseDeadlineToUtc(
            deadline.date,
            deadline.timezone || conf.timezone
          );
          return deadlineDate ? { conf, deadline, deadlineDate } : null;
        })
        .filter((item): item is DeadlineEvent => item !== null);

      const includeDeadline =
        showDeadlines &&
        (selectedCategories.size === 0 || matchesCategory);

      if (includeDeadline) {
        for (const item of submissionDeadlines) {
          const key = format(item.deadlineDate, "yyyy-MM-dd");
          ensureBucket(key).deadlines.push(item);
        }
      }

      const startDate = parseCalendarDate(conf.start);
      const endDate = parseCalendarDate(conf.end);

      if (matchesCategory && startDate) {
        const spanEnd = endDate && endDate >= startDate ? endDate : startDate;
        const color =
          (matchingTag && categoryColorMap.get(matchingTag)) ||
          (confTags[0] && categoryColorMap.get(confTags[0])) ||
          "bg-gray-500";
        const spanEvent: ConferenceSpanEvent = {
          conf,
          startDate,
          endDate,
          color,
        };

        let cursor = startDate;
        for (let step = 0; step < 31 && cursor <= spanEnd; step++) {
          const key = format(cursor, "yyyy-MM-dd");
          ensureBucket(key).conferences.push(spanEvent);
          cursor = addDays(cursor, 1);
        }
      }

      if (query !== "" && (includeDeadline || matchesCategory)) {
        const firstSub = submissionDeadlines[0] ?? null;
        const primaryDate = firstSub?.deadlineDate || startDate;
        if (primaryDate) {
          matchedConferences.push({
            conf,
            primaryDate,
            submissionDeadline: firstSub,
          });
        }
      }
    }

    matchedConferences.sort(
      (a, b) => a.primaryDate.getTime() - b.primaryDate.getTime()
    );

    return { dayIndex: index, searchResults: matchedConferences };
  }, [searchQuery, selectedCategories, showDeadlines, categoryColorMap]);

  const openDayModal = (date: Date) => {
    const key = format(date, "yyyy-MM-dd");
    setSelectedDayEvents({
      date,
      events: dayIndex.get(key) ?? EMPTY_DAY_EVENTS,
    });
  };

  const renderEventPreview = (events: DayEvents) => {
    if (events.deadlines.length === 0 && events.conferences.length === 0) {
      return null;
    }

    return (
      <div className="p-2 max-w-[220px]">
        {events.deadlines.length > 0 && (
          <div className="mb-2">
            <p className="font-semibold text-red-500">Deadlines:</p>
            {events.deadlines.map(({ conf, deadline }, idx) => (
              <div key={`${conf.id}-${deadline.type}-${idx}`} className="text-sm">
                {conf.title} ({deadline.label})
              </div>
            ))}
          </div>
        )}
        {events.conferences.length > 0 && (
          <div>
            <p className="font-semibold text-purple-600">Conferences:</p>
            {events.conferences.map(({ conf }) => (
              <div key={conf.id} className="text-sm">
                {conf.title}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  const renderDayContent = (date: Date) => {
    const key = format(date, "yyyy-MM-dd");
    const dayEvents = dayIndex.get(key) ?? EMPTY_DAY_EVENTS;
    const hasEvents =
      dayEvents.deadlines.length > 0 || dayEvents.conferences.length > 0;
    const hasDeadline = showDeadlines && dayEvents.deadlines.length > 0;

    return (
      <div
        className="relative w-full h-full flex flex-col"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          openDayModal(date);
        }}
      >
        <div className="h-10 flex items-center justify-center">
          <span>{format(date, "d")}</span>
        </div>

        <div className="absolute bottom-2 left-0 right-0 flex flex-col-reverse gap-[1px]">
          {dayEvents.conferences.map(({ conf, startDate, endDate, color }) => {
            let lineClass = "w-[calc(100%+1rem)] -left-2 relative";
            if (isSameDay(date, startDate)) {
              lineClass += " rounded-l-sm";
            }
            if (endDate && isSameDay(date, endDate)) {
              lineClass += " rounded-r-sm";
            }
            return (
              <div
                key={`conf-${conf.id}`}
                className={`h-[2px] ${lineClass} ${color}`}
              />
            );
          })}
          {hasDeadline && (
            <div className="h-[2px] w-[calc(100%+1rem)] -left-2 relative bg-red-500" />
          )}
        </div>

        {hasEvents && (
          <Tooltip>
            <TooltipTrigger className="absolute inset-0" />
            <TooltipContent>{renderEventPreview(dayEvents)}</TooltipContent>
          </Tooltip>
        )}
      </div>
    );
  };

  const renderEventDetails = (
    conf: Conference,
    matchedDeadline?: DeadlineEvent
  ) => {
    const startDate = parseCalendarDate(conf.start);
    const endDate = parseCalendarDate(conf.end);
    const location = getLocationString(conf);
    const deadlineTimezone =
      matchedDeadline?.deadline.timezone || conf.timezone;

    return (
      <div className="border-b last:border-b-0 pb-4 last:pb-0 mb-4 last:mb-0">
        <div className="flex justify-between items-start">
          <div>
            <h3 className="font-semibold text-lg text-neutral-900">
              {conf.title} {conf.year}
            </h3>
            {conf.full_name && (
              <p className="text-sm text-neutral-600 mb-2">{conf.full_name}</p>
            )}
          </div>
          {conf.link && (
            <a
              href={conf.link}
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-500 hover:text-blue-600 flex items-center gap-1 text-sm"
            >
              Website
              <svg
                className="w-4 h-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
              >
                <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                <polyline points="15 3 21 3 21 9" />
                <line x1="10" y1="14" x2="21" y2="3" />
              </svg>
            </a>
          )}
        </div>

        <div className="space-y-2 mt-3">
          {matchedDeadline && (
            <div className="flex items-start gap-2">
              <span className="font-medium text-sm text-neutral-900">
                {matchedDeadline.deadline.label}:
              </span>
              <div className="text-sm text-neutral-900">
                <div>{format(matchedDeadline.deadlineDate, "MMMM d, yyyy")}</div>
                {deadlineTimezone && (
                  <div className="text-neutral-500 text-xs">
                    Timezone: {deadlineTimezone}
                  </div>
                )}
              </div>
            </div>
          )}

          {startDate && (
            <div className="flex items-start gap-2">
              <span className="font-medium text-sm text-neutral-900">Date:</span>
              <div className="text-sm text-neutral-900">
                <div>
                  {format(startDate, "MMMM d")}
                  {endDate
                    ? ` - ${format(endDate, "MMMM d, yyyy")}`
                    : `, ${format(startDate, "yyyy")}`}
                </div>
              </div>
            </div>
          )}

          {location && (
            <div className="flex items-start gap-2">
              <span className="font-medium text-sm text-neutral-900">
                Location:
              </span>
              <span className="text-sm text-neutral-900">{location}</span>
            </div>
          )}

          {conf.note && (
            <div className="flex items-start gap-2 mt-2">
              <span className="font-medium text-sm text-neutral-900">Note:</span>
              <div
                className="text-sm text-neutral-900"
                dangerouslySetInnerHTML={{ __html: conf.note }}
              />
            </div>
          )}
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          {Array.isArray(conf.tags) &&
            conf.tags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center px-2 py-1 rounded-full text-xs bg-neutral-100 text-neutral-900"
              >
                <Tag className="h-3 w-3 mr-1" />
                {formatTagLabel(tag)}
              </span>
            ))}
        </div>
      </div>
    );
  };

  const renderLegend = () => (
    <div className="flex flex-wrap gap-3 justify-center items-center mb-4">
      <div className="flex gap-3 items-center">
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              onClick={() => setShowDeadlines(!showDeadlines)}
              className={`
                flex items-center gap-2 px-3 py-1.5
                rounded-lg border border-red-200
                bg-white hover:bg-red-50
                transition-all duration-200
                cursor-pointer
                ${showDeadlines ? "ring-2 ring-primary ring-offset-2" : ""}
              `}
            >
              <div className="w-3 h-3 bg-red-500 rounded-full" />
              <span className="text-sm">Submission Deadlines</span>
            </button>
          </TooltipTrigger>
          <TooltipContent>
            <p>Click to toggle submission deadlines</p>
          </TooltipContent>
        </Tooltip>
      </div>

      <div className="h-6 w-px bg-neutral-200" />

      {categories.map(({ id, label, color }) => (
        <Tooltip key={id}>
          <TooltipTrigger asChild>
            <button
              onClick={() => {
                const next = new Set(selectedCategories);
                if (next.has(id)) {
                  next.delete(id);
                } else {
                  next.add(id);
                }
                setSelectedCategories(next);
              }}
              className={`
                flex items-center gap-2 px-3 py-1.5
                rounded-lg border border-neutral-200
                bg-white hover:bg-neutral-50
                transition-all duration-200
                cursor-pointer
                ${selectedCategories.has(id) ? "ring-2 ring-primary ring-offset-2" : ""}
              `}
            >
              <div className={`w-3 h-3 rounded-full ${color}`} />
              <span className="text-sm">{label}</span>
            </button>
          </TooltipTrigger>
          <TooltipContent>
            <p>Click to toggle {label}</p>
          </TooltipContent>
        </Tooltip>
      ))}

      {(selectedCategories.size < categories.length || !showDeadlines) && (
        <button
          onClick={() => {
            setSelectedCategories(new Set(categories.map((c) => c.id)));
            setShowDeadlines(true);
          }}
          className="text-sm text-green-600 bg-green-50 hover:bg-green-100 hover:text-green-700
            px-3 py-1.5 rounded-lg border border-green-200
            transition-colors flex items-center gap-2"
        >
          <Plus className="h-4 w-4" />
          Select All
        </button>
      )}

      {(selectedCategories.size > 0 || showDeadlines) && (
        <button
          onClick={() => {
            setSelectedCategories(new Set());
            setShowDeadlines(false);
          }}
          className="text-sm text-red-600 bg-red-50 hover:bg-red-100 hover:text-red-700
            px-3 py-1.5 rounded-lg border border-red-200
            transition-colors flex items-center gap-2"
        >
          <X className="h-4 w-4" />
          Deselect All
        </button>
      )}
    </div>
  );

  const renderViewToggle = () => (
    <div className="flex flex-col items-center gap-4 mb-6">
      <div className="bg-neutral-100 rounded-lg p-1 inline-flex">
        <button
          onClick={() => setIsYearView(false)}
          className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
            !isYearView
              ? "bg-white shadow-sm text-primary"
              : "text-neutral-600 hover:text-neutral-900"
          }`}
        >
          Month View
        </button>
        <button
          onClick={() => setIsYearView(true)}
          className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
            isYearView
              ? "bg-white shadow-sm text-primary"
              : "text-neutral-600 hover:text-neutral-900"
          }`}
        >
          Year View
        </button>
      </div>

      {isYearView && (
        <div className="flex items-center gap-4">
          <button
            onClick={() => {
              const newYear = currentYear - 1;
              setCurrentYear(newYear);
              setSelectedDate(new Date(newYear, 0, 1));
            }}
            className="p-2 hover:bg-neutral-100 rounded-full transition-colors"
            aria-label="Previous year"
          >
            <svg
              className="w-5 h-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
            >
              <path
                d="M15 18l-6-6 6-6"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
          <span className="text-lg font-semibold">{currentYear}</span>
          <button
            onClick={() => {
              const newYear = currentYear + 1;
              setCurrentYear(newYear);
              setSelectedDate(new Date(newYear, 0, 1));
            }}
            className="p-2 hover:bg-neutral-100 rounded-full transition-colors"
            aria-label="Next year"
          >
            <svg
              className="w-5 h-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
            >
              <path
                d="M9 18l6-6-6-6"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </div>
      )}
    </div>
  );

  const handleMonthChange = (month: Date) => {
    setCurrentMonth(month);
    setSelectedDate(month);
  };

  return (
    <div className="min-h-screen bg-neutral-light">
      <Header onSearch={setSearchQuery} />

      {searchQuery && (
        <div className="p-6 bg-white border-b">
          <div className="max-w-4xl mx-auto">
            <h2 className="text-lg font-semibold mb-4">
              Search Results for &ldquo;{searchQuery}&rdquo;
            </h2>
            <div className="space-y-4">
              {searchResults.map(({ conf, primaryDate, submissionDeadline }) => (
                <div
                  key={conf.id || conf.title}
                  className="p-4 border rounded-lg hover:bg-neutral-50 cursor-pointer"
                  onClick={() => {
                    setSelectedDate(primaryDate);
                    openDayModal(primaryDate);
                  }}
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <h3 className="font-semibold">
                        {conf.title} {conf.year}
                      </h3>
                      {conf.full_name && (
                        <p className="text-sm text-neutral-600">{conf.full_name}</p>
                      )}
                    </div>
                    {submissionDeadline && (
                      <span className="text-sm text-red-500">
                        {submissionDeadline.deadline.label}:{" "}
                        {format(submissionDeadline.deadlineDate, "MMM d, yyyy")}
                      </span>
                    )}
                  </div>
                  {Array.isArray(conf.tags) && conf.tags.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {conf.tags.map((tag) => (
                        <span
                          key={tag}
                          className="inline-flex items-center px-2 py-1 rounded-full text-xs bg-neutral-100"
                        >
                          <Tag className="h-3 w-3 mr-1" />
                          {formatTagLabel(tag)}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
              {searchResults.length === 0 && (
                <p className="text-neutral-600">
                  No conferences found matching your search.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="p-6">
        <div className="max-w-7xl mx-auto">
          {renderViewToggle()}
          {renderLegend()}

          <div className="grid grid-cols-1 gap-8">
            <div className="mx-auto w-full max-w-4xl">
              <Calendar
                mode="single"
                selected={selectedDate}
                onSelect={setSelectedDate}
                numberOfMonths={isYearView ? 12 : 1}
                showOutsideDays={false}
                defaultMonth={new Date(currentYear, 0)}
                month={isYearView ? new Date(currentYear, 0) : currentMonth}
                onMonthChange={handleMonthChange}
                fromMonth={isYearView ? new Date(currentYear, 0) : undefined}
                toMonth={isYearView ? new Date(currentYear, 11) : undefined}
                className="bg-white rounded-lg p-6 shadow-sm mx-auto w-full"
                components={{
                  Day: ({ date, displayMonth }: DayProps) => {
                    const isOutsideDay =
                      date.getMonth() !== displayMonth.getMonth();
                    if (isOutsideDay) {
                      return null;
                    }
                    return (
                      <div
                        role="button"
                        tabIndex={0}
                        className="w-full h-full p-2 cursor-pointer"
                      >
                        {renderDayContent(date)}
                      </div>
                    );
                  },
                }}
                classNames={{
                  months: `grid ${
                    isYearView ? "grid-cols-3 gap-4" : ""
                  } justify-center`,
                  month: "space-y-4",
                  caption: "flex justify-center pt-1 relative items-center mb-4",
                  caption_label: "text-lg font-semibold",
                  head_row: "flex",
                  head_cell:
                    "text-muted-foreground rounded-md w-10 font-normal text-[0.8rem]",
                  row: "flex w-full mt-2",
                  cell: "h-16 w-10 text-center text-sm p-0 relative focus-within:relative focus-within:z-20 hover:bg-neutral-50",
                  day: "h-16 w-10 p-0 font-normal hover:bg-neutral-100 rounded-lg transition-colors",
                  day_today: "bg-neutral-100 text-primary font-semibold",
                  day_outside: "hidden",
                  nav: "space-x-1 flex items-center",
                  nav_button: isYearView
                    ? "hidden"
                    : "h-7 w-7 bg-transparent p-0 opacity-50 hover:opacity-100",
                  nav_button_previous: "absolute left-1",
                  nav_button_next: "absolute right-1",
                }}
              />
            </div>
          </div>
        </div>
      </div>

      <Dialog
        open={selectedDayEvents.date !== null}
        onOpenChange={() =>
          setSelectedDayEvents({ date: null, events: EMPTY_DAY_EVENTS })
        }
      >
        <DialogContent
          className="max-w-2xl max-h-[80vh] overflow-y-auto"
          aria-describedby="dialog-description"
        >
          <DialogHeader>
            <DialogTitle>
              Events for{" "}
              {selectedDayEvents.date
                ? format(selectedDayEvents.date, "MMMM d, yyyy")
                : ""}
            </DialogTitle>
            <div id="dialog-description" className="text-sm text-neutral-600">
              View conference details and deadlines for this date.
            </div>
          </DialogHeader>
          <div className="space-y-4">
            {selectedDayEvents.events.deadlines.length > 0 && (
              <div>
                <h3 className="text-lg font-semibold text-red-500 mb-3">
                  Submission Deadlines
                </h3>
                <div className="space-y-4">
                  {selectedDayEvents.events.deadlines.map((item, idx) => (
                    <div key={`${item.conf.id}-${item.deadline.type}-${idx}`}>
                      {renderEventDetails(item.conf, item)}
                    </div>
                  ))}
                </div>
              </div>
            )}
            {selectedDayEvents.events.conferences.length > 0 && (
              <div>
                <h3 className="text-lg font-semibold text-purple-600 mb-3">
                  Conferences
                </h3>
                <div className="space-y-4">
                  {selectedDayEvents.events.conferences.map(({ conf }) => (
                    <div key={conf.id || conf.title}>
                      {renderEventDetails(conf)}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default CalendarPage;
