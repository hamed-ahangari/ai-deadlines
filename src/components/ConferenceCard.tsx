import { useState } from "react";
import { CalendarDays, Globe, Tag, Clock, AlarmClock } from "lucide-react";
import { formatDistanceToNow, isValid, isPast } from "date-fns";
import type { Conference } from "@/types/conference";
import { parseDeadlineToUtc } from "@/utils/dateUtils";
import { getCityCountry } from "@/utils/conferenceUtils";
import {
  getCountdownColorClass,
  getDaysRemaining,
  getNextUpcomingDeadline,
  getPrimaryDeadline,
} from "@/utils/deadlineUtils";
import ConferenceDialog from "./ConferenceDialog";

interface ConferenceCardProps {
  conference: Conference;
  onTagClick?: (tag: string) => void;
}

const ConferenceCard = ({ conference, onTagClick }: ConferenceCardProps) => {
  const [dialogOpen, setDialogOpen] = useState(false);

  const nextDeadline =
    getNextUpcomingDeadline(conference) || getPrimaryDeadline(conference);
  const deadlineDate = nextDeadline
    ? parseDeadlineToUtc(nextDeadline.date, nextDeadline.timezone || conference.timezone)
    : null;

  const getTimeRemaining = () => {
    if (!deadlineDate || !isValid(deadlineDate)) {
      return "TBD";
    }
    if (isPast(deadlineDate)) {
      return "Deadline passed";
    }
    return formatDistanceToNow(deadlineDate, { addSuffix: true });
  };

  const daysRemaining = nextDeadline
    ? getDaysRemaining(nextDeadline, conference.timezone)
    : null;
  const countdownColorClass = getCountdownColorClass(daysRemaining);
  const location = getCityCountry(conference);

  const handleCardClick = (e: React.MouseEvent) => {
    if (
      !(e.target as HTMLElement).closest("a") &&
      !(e.target as HTMLElement).closest(".tag-button")
    ) {
      setDialogOpen(true);
    }
  };

  return (
    <>
      <div
        className="bg-white rounded-lg shadow-sm hover:shadow-md transition-shadow p-4 flex flex-col cursor-pointer"
        onClick={handleCardClick}
      >
        <div className="flex justify-between items-start mb-2">
          <h3 className="text-lg font-semibold text-primary">
            {conference.title} {conference.year}
          </h3>
          {conference.link && (
            <a
              href={conference.link}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:underline"
              onClick={(e) => e.stopPropagation()}
            >
              <Globe className="h-4 w-4 mr-2 flex-shrink-0" />
            </a>
          )}
        </div>

        <div className="flex flex-col gap-2 mb-3">
          <div className="flex items-center text-neutral">
            <CalendarDays className="h-4 w-4 mr-2 flex-shrink-0" />
            <span className="text-sm truncate">{conference.date}</span>
          </div>
          {location && (
            <div className="flex items-center text-neutral">
              <Globe className="h-4 w-4 mr-2 flex-shrink-0" />
              <span className="text-sm truncate">{location}</span>
            </div>
          )}
          <div className="flex items-center text-neutral">
            <Clock className="h-4 w-4 mr-2 flex-shrink-0" />
            <span className="text-sm truncate">
              {nextDeadline
                ? `${nextDeadline.label}: ${nextDeadline.date}`
                : conference.deadline || "TBD"}
            </span>
          </div>
          <div className="flex items-center">
            <AlarmClock
              className={`h-4 w-4 mr-2 flex-shrink-0 ${countdownColorClass}`}
            />
            <span className={`text-sm font-medium truncate ${countdownColorClass}`}>
              {getTimeRemaining()}
            </span>
          </div>
        </div>

        {Array.isArray(conference.tags) && conference.tags.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {conference.tags.map((tag) => (
              <button
                key={tag}
                className="tag tag-button"
                onClick={(e) => {
                  e.stopPropagation();
                  onTagClick?.(tag);
                }}
              >
                <Tag className="h-3 w-3 mr-1" />
                {tag}
              </button>
            ))}
          </div>
        )}
      </div>

      {dialogOpen && (
        <ConferenceDialog
          conference={conference}
          open={dialogOpen}
          onOpenChange={setDialogOpen}
        />
      )}
    </>
  );
};

export default ConferenceCard;
