import { useState, useEffect } from "react";
import {
  CalendarDays,
  Globe,
  Tag,
  Clock,
  AlarmClock,
  CalendarPlus,
} from "lucide-react";
import { isValid, format } from "date-fns";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Conference, Deadline } from "@/types/conference";
import { parseDeadlineToUtc } from "@/utils/dateUtils";
import { getLocationString } from "@/utils/conferenceUtils";
import {
  getNextUpcomingDeadline,
  getUpcomingDeadlines,
  getDaysRemaining,
  getCountdownColorClass,
} from "@/utils/deadlineUtils";

interface ConferenceDialogProps {
  conference: Conference;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function formatCountdown(deadlineMs: number | null): string {
  if (deadlineMs === null) return "TBD";
  const difference = deadlineMs - Date.now();
  if (difference <= 0) return "Deadline passed";

  const days = Math.floor(difference / (1000 * 60 * 60 * 24));
  const hours = Math.floor((difference % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  const minutes = Math.floor((difference % (1000 * 60 * 60)) / (1000 * 60));
  const seconds = Math.floor((difference % (1000 * 60)) / 1000);
  return `${days}d ${hours}h ${minutes}m ${seconds}s`;
}

const ConferenceDialog = ({
  conference,
  open,
  onOpenChange,
}: ConferenceDialogProps) => {
  const upcomingDeadlines = getUpcomingDeadlines(conference);
  const nextDeadline = getNextUpcomingDeadline(conference);
  const deadlineTimezone = nextDeadline?.timezone || conference.timezone;
  const deadlineDate = nextDeadline
    ? parseDeadlineToUtc(nextDeadline.date, deadlineTimezone)
    : null;
  const deadlineMs =
    deadlineDate && isValid(deadlineDate) ? deadlineDate.getTime() : null;

  const [countdown, setCountdown] = useState<string>(() =>
    formatCountdown(deadlineMs)
  );
  const [calendarError, setCalendarError] = useState<string | null>(null);

  const location = getLocationString(conference, "Location TBD");
  const daysRemaining = nextDeadline
    ? getDaysRemaining(nextDeadline, conference.timezone)
    : null;
  const countdownColorClass = getCountdownColorClass(daysRemaining);

  useEffect(() => {
    if (!open) return;

    const update = () => setCountdown(formatCountdown(deadlineMs));
    update();

    if (deadlineMs === null || deadlineMs <= Date.now()) {
      return;
    }

    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [open, deadlineMs]);

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      setCalendarError(null);
    }
    onOpenChange(nextOpen);
  };

  const createCalendarEvent = (type: "google" | "apple") => {
    setCalendarError(null);
    try {
      if (!nextDeadline || !deadlineDate || !isValid(deadlineDate)) {
        throw new Error("No valid upcoming deadline found");
      }

      const endDate = new Date(deadlineDate.getTime() + 60 * 60 * 1000);
      const formatCalendarDate = (date: Date) => format(date, "yyyyMMdd'T'HHmmss");
      const escapeICSText = (value: string) =>
        value
          .replace(/\\/g, "\\\\")
          .replace(/\n/g, "\\n")
          .replace(/,/g, "\\,")
          .replace(/;/g, "\\;");

      const eventTitle = `${conference.title} ${nextDeadline.label}`;
      const localTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const descriptionText =
        `${nextDeadline.label} for ${conference.full_name || conference.title}\n` +
        `Deadline: ${format(deadlineDate, "MMMM d, yyyy 'at' HH:mm:ss")} (${localTimezone})\n` +
        `Dates: ${conference.date}\n` +
        `Location: ${location}\n` +
        (conference.link ? `Website: ${conference.link}` : "");

      if (type === "google") {
        const params = new URLSearchParams({
          action: "TEMPLATE",
          text: eventTitle,
          dates: `${formatCalendarDate(deadlineDate)}/${formatCalendarDate(endDate)}`,
          details: descriptionText,
          location,
          ctz: localTimezone,
          sprop: `website:${conference.link || ""}`,
        });
        window.open(
          `https://calendar.google.com/calendar/render?${params.toString()}`,
          "_blank",
          "noopener,noreferrer"
        );
      } else {
        const calendarContent = [
          "BEGIN:VCALENDAR",
          "VERSION:2.0",
          "PRODID:-//Conference and Workshop Deadlines for MM Forensics//EN",
          "BEGIN:VEVENT",
          `URL:${escapeICSText(conference.link || "")}`,
          `DTSTART:${formatCalendarDate(deadlineDate)}`,
          `DTEND:${formatCalendarDate(endDate)}`,
          `SUMMARY:${escapeICSText(eventTitle)}`,
          `DESCRIPTION:${escapeICSText(descriptionText)}`,
          `LOCATION:${escapeICSText(location)}`,
          "END:VEVENT",
          "END:VCALENDAR",
        ].join("\n");

        const link = document.createElement("a");
        link.href = `data:text/calendar;charset=utf8,${encodeURIComponent(calendarContent)}`;
        link.download = `${conference.title.toLowerCase().replace(/\s+/g, "-")}-deadline.ics`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }
    } catch (error) {
      setCalendarError(
        error instanceof Error
          ? error.message
          : "Could not create calendar event."
      );
    }
  };

  const localTZ = Intl.DateTimeFormat().resolvedOptions().timeZone;

  const formatDeadlineDisplay = () => {
    if (!deadlineDate || !isValid(deadlineDate)) return null;

    return (
      <div className="text-sm text-neutral-500">
        <div>
          {format(deadlineDate, "MMMM d, yyyy 'at' HH:mm:ss")} ({localTZ})
        </div>
        {deadlineTimezone && deadlineTimezone !== localTZ && (
          <div className="text-xs">Conference timezone: {deadlineTimezone}</div>
        )}
      </div>
    );
  };

  const formatDeadlineDate = (deadline: Deadline) => {
    if (!deadline.date || deadline.date === "TBD") return "TBD";
    const localDate = parseDeadlineToUtc(
      deadline.date,
      deadline.timezone || conference.timezone
    );
    if (!localDate || !isValid(localDate)) return deadline.date;
    return `${format(localDate, "MMMM d, yyyy")} (${localTZ})`;
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-lg w-full">
        <DialogHeader>
          <DialogTitle className="text-2xl font-bold text-blue-600">
            {conference.title} {conference.year}
          </DialogTitle>
          <DialogDescription className="text-base text-gray-700">
            {conference.full_name}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 mt-4">
          <div className="space-y-4">
            <div className="flex items-start gap-2">
              <CalendarDays className="h-5 w-5 mt-0.5 text-gray-500" />
              <div>
                <p className="font-medium">Dates</p>
                <p className="text-sm text-gray-500">{conference.date}</p>
              </div>
            </div>

            <div className="flex items-start gap-2">
              <Globe className="h-5 w-5 mt-0.5 text-gray-500" />
              <div>
                <p className="font-medium">Venue</p>
                <p className="text-sm text-gray-500">{location}</p>
              </div>
            </div>

            <div className="flex items-start gap-2">
              <Clock className="h-5 w-5 mt-0.5 text-gray-500" />
              <div className="space-y-2 flex-1">
                <p className="font-medium">Important Deadlines</p>
                <div className="text-sm text-gray-500 space-y-2">
                  {upcomingDeadlines.length > 0 ? (
                    upcomingDeadlines.map((deadline, index) => {
                      const isNext =
                        nextDeadline !== null &&
                        deadline.date === nextDeadline.date &&
                        deadline.type === nextDeadline.type;
                      const itemDaysRemaining = getDaysRemaining(
                        deadline,
                        conference.timezone
                      );
                      const daysColorClass =
                        getCountdownColorClass(itemDaysRemaining);
                      return (
                        <div
                          key={`${deadline.type}-${index}`}
                          className={`rounded-md p-2 ${
                            isNext
                              ? "bg-blue-100 border border-blue-200"
                              : "bg-gray-100"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p
                              className={`flex-1 ${
                                isNext ? "font-medium text-blue-800" : ""
                              }`}
                            >
                              {deadline.label}: {formatDeadlineDate(deadline)}
                              {isNext && <span className="ml-2 text-xs">(Next)</span>}
                            </p>
                            {itemDaysRemaining !== null && itemDaysRemaining > 0 && (
                              <span
                                className={`text-xs font-medium whitespace-nowrap ${daysColorClass}`}
                              >
                                {itemDaysRemaining}{" "}
                                {itemDaysRemaining === 1 ? "day" : "days"}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="bg-gray-100 rounded-md p-2">
                      <p>No upcoming deadlines</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center">
            <AlarmClock
              className={`h-5 w-5 mr-3 flex-shrink-0 ${countdownColorClass}`}
            />
            <div>
              <span className={`font-medium ${countdownColorClass}`}>
                {countdown}
              </span>
              {formatDeadlineDisplay()}
            </div>
          </div>

          {Array.isArray(conference.tags) && conference.tags.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {conference.tags.map((tag) => (
                <span key={tag} className="tag">
                  <Tag className="h-3 w-3 mr-1" />
                  {tag}
                </span>
              ))}
            </div>
          )}

          {conference.note && (
            <div
              className="text-sm text-neutral-600 mt-2 p-3 bg-neutral-50 rounded-lg"
              dangerouslySetInnerHTML={{
                __html: conference.note.replace(
                  /<a(.*?)>/g,
                  '<a$1 style="color: #3b82f6; font-weight: 500; text-decoration: underline; text-underline-offset: 2px;">'
                ),
              }}
            />
          )}

          {calendarError && (
            <p className="text-sm text-red-600" role="alert">
              {calendarError}
            </p>
          )}

          <div className="flex items-center justify-between pt-2">
            {conference.link && (
              <Button
                variant="ghost"
                size="sm"
                className="text-base text-primary hover:underline p-0"
                asChild
              >
                <a
                  href={conference.link}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Visit website
                </a>
              </Button>
            )}

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-sm focus-visible:ring-0 focus:outline-none"
                >
                  <CalendarPlus className="h-4 w-4 mr-2" />
                  Add to Calendar
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="bg-white" align="end">
                <DropdownMenuItem
                  className="text-neutral-800 hover:bg-neutral-100"
                  onClick={() => createCalendarEvent("google")}
                >
                  Add to Google Calendar
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="text-neutral-800 hover:bg-neutral-100"
                  onClick={() => createCalendarEvent("apple")}
                >
                  Add to Apple Calendar
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ConferenceDialog;
