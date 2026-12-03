import { useState, useMemo } from "react";
import { useSearchParams } from "react-router";
import { X, Globe, HelpCircle } from "lucide-react";
import Header from "@/components/Header";
import ConferenceCard from "@/components/ConferenceCard";
import conferencesData from "@/utils/conferenceLoader";
import type { Conference } from "@/types/conference";
import { Switch } from "@/components/ui/switch";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { getAllCountries } from "@/utils/countryExtractor";
import { sortConferencesByDeadline } from "@/utils/conferenceUtils";
import { hasUpcomingDeadlines, hasOpenSubmissions } from "@/utils/deadlineUtils";

const Index = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchQuery, setSearchQuery] = useState("");
  const [showPastConferences, setShowPastConferences] = useState(false);
  const [showTopTierOnly, setShowTopTierOnly] = useState(false);
  const [showOpenSubmissionsOnly, setShowOpenSubmissionsOnly] = useState(true);

  const selectedTags = useMemo(() => {
    const param = searchParams.get("tags");
    return new Set(param ? param.split(",").filter(Boolean) : []);
  }, [searchParams]);

  const selectedCountries = useMemo(() => {
    const param = searchParams.get("countries");
    return new Set(param ? param.split(",").filter(Boolean) : []);
  }, [searchParams]);

  const allCountries = useMemo(() => getAllCountries(conferencesData), []);

  const updateSearchParams = (updates: Record<string, Set<string>>) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        for (const [key, values] of Object.entries(updates)) {
          if (values.size > 0) {
            next.set(key, Array.from(values).join(","));
          } else {
            next.delete(key);
          }
        }
        return next;
      },
      { replace: true }
    );
  };

  const toggleTag = (tag: string) => {
    const next = new Set(selectedTags);
    if (next.has(tag)) {
      next.delete(tag);
    } else {
      next.add(tag);
    }
    updateSearchParams({ tags: next });
  };

  const toggleCountry = (country: string) => {
    const next = new Set(selectedCountries);
    if (next.has(country)) {
      next.delete(country);
    } else {
      next.add(country);
    }
    updateSearchParams({ countries: next });
  };

  const categoryButtons = useMemo(() => {
    const relevantConferences = conferencesData.filter((conf: Conference) => {
      if (!showPastConferences && !hasUpcomingDeadlines(conf)) return false;
      if (showTopTierOnly && conf.era_rating !== "a") return false;
      if (showOpenSubmissionsOnly && !hasOpenSubmissions(conf)) return false;
      return true;
    });

    const tagCounts = new Map<string, number>();
    for (const conf of relevantConferences) {
      if (Array.isArray(conf.tags)) {
        for (const tag of conf.tags) {
          tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
        }
      }
    }

    return Array.from(tagCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([tag]) => ({
        id: tag,
        label: tag
          .split("-")
          .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
          .join(" "),
      }));
  }, [showPastConferences, showTopTierOnly, showOpenSubmissionsOnly]);

  const filteredConferences = useMemo(() => {
    const query = searchQuery.toLowerCase();
    const filtered = conferencesData.filter((conf: Conference) => {
      if (!showPastConferences && !hasUpcomingDeadlines(conf)) return false;
      if (showTopTierOnly && conf.era_rating !== "a") return false;
      if (showOpenSubmissionsOnly && !hasOpenSubmissions(conf)) return false;

      const matchesTags =
        selectedTags.size === 0 ||
        (Array.isArray(conf.tags) && conf.tags.some((tag) => selectedTags.has(tag)));

      const matchesCountry =
        selectedCountries.size === 0 ||
        (conf.country !== undefined && selectedCountries.has(conf.country));

      const matchesSearch =
        query === "" ||
        conf.title.toLowerCase().includes(query) ||
        (conf.full_name?.toLowerCase().includes(query) ?? false);

      return matchesTags && matchesCountry && matchesSearch;
    });

    return sortConferencesByDeadline(filtered);
  }, [
    selectedTags,
    selectedCountries,
    searchQuery,
    showPastConferences,
    showTopTierOnly,
    showOpenSubmissionsOnly,
  ]);

  return (
    <div className="min-h-screen bg-neutral-light">
      <Header onSearch={setSearchQuery} />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="space-y-4 py-4">
          {/* Category filter buttons */}
          <div className="bg-white shadow rounded-lg p-4">
            <div className="flex flex-wrap gap-2">
              {categoryButtons.map((category) => (
                <button
                  key={category.id}
                  className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                    selectedTags.has(category.id)
                      ? "bg-blue-100 text-blue-800 hover:bg-blue-200"
                      : "bg-neutral-100 text-neutral-700 hover:bg-neutral-200"
                  }`}
                  onClick={() => toggleTag(category.id)}
                >
                  {category.label}
                </button>
              ))}
            </div>
          </div>

          {/* Controls row with toggles and country filter */}
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2 bg-white p-2 rounded-md shadow-sm">
              <label htmlFor="show-past" className="text-sm text-neutral-600">
                Show past conferences
              </label>
              <Switch
                id="show-past"
                checked={showPastConferences}
                onCheckedChange={(checked) => {
                  setShowPastConferences(checked);
                  if (checked) {
                    setShowOpenSubmissionsOnly(false);
                  }
                }}
              />
            </div>

            <div className="flex items-center gap-2 bg-white p-2 rounded-md shadow-sm">
              <label htmlFor="top-tier-only" className="text-sm text-neutral-600 flex items-center gap-1">
                Top tier only
                <Tooltip>
                  <TooltipTrigger asChild>
                    <HelpCircle className="h-3.5 w-3.5 text-neutral-400 hover:text-neutral-600 cursor-help" />
                  </TooltipTrigger>
                  <TooltipContent side="top" className="max-w-xs">
                    <p>
                      Filter on only conferences which have an ERA rating of A according to{" "}
                      <a
                        href="http://www.conferenceranks.com/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 hover:underline"
                      >
                        conferenceranks.com
                      </a>
                    </p>
                  </TooltipContent>
                </Tooltip>
              </label>
              <Switch
                id="top-tier-only"
                checked={showTopTierOnly}
                onCheckedChange={setShowTopTierOnly}
              />
            </div>

            <div className="flex items-center gap-2 bg-white p-2 rounded-md shadow-sm">
              <label htmlFor="open-submissions-only" className="text-sm text-neutral-600">
                Open submissions only
              </label>
              <Switch
                id="open-submissions-only"
                checked={showOpenSubmissionsOnly}
                onCheckedChange={(checked) => {
                  setShowOpenSubmissionsOnly(checked);
                  if (checked) {
                    setShowPastConferences(false);
                  }
                }}
              />
            </div>

            <div className="flex items-center gap-2 bg-white p-2 rounded-md shadow-sm">
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" size="sm" className="h-8 gap-1">
                    <Globe className="h-4 w-4" />
                    Filter by Country
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-64 p-4 bg-white" align="start">
                  <div className="space-y-4">
                    <div>
                      <div className="mb-4">
                        <h4 className="text-sm font-medium text-gray-800">Country</h4>
                      </div>
                      <div
                        className="max-h-60 overflow-y-auto space-y-2 bg-white overscroll-contain touch-pan-y"
                        style={{ WebkitOverflowScrolling: "touch" }}
                      >
                        {allCountries.map((country) => (
                          <div
                            key={country}
                            className="flex items-center space-x-2 hover:bg-gray-50 p-1 rounded"
                          >
                            <Checkbox
                              id={`country-${country}`}
                              checked={selectedCountries.has(country)}
                              onCheckedChange={() => toggleCountry(country)}
                            />
                            <label
                              htmlFor={`country-${country}`}
                              className="text-sm font-medium text-gray-700 cursor-pointer w-full py-1"
                            >
                              {country}
                            </label>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </PopoverContent>
              </Popover>

              {Array.from(selectedCountries).map((country) => (
                <button
                  key={country}
                  className="inline-flex items-center px-3 py-1 rounded-full text-sm bg-blue-100 text-blue-800 hover:bg-blue-200 font-medium"
                  onClick={() => toggleCountry(country)}
                >
                  {country}
                  <X className="ml-1 h-3 w-3" />
                </button>
              ))}

              {(selectedTags.size > 0 || selectedCountries.size > 0) && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    updateSearchParams({ tags: new Set(), countries: new Set() })
                  }
                  className="text-neutral-500 hover:text-neutral-700"
                >
                  Clear all filters
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {filteredConferences.length === 0 && (
          <div className="bg-amber-50 border border-amber-200 text-amber-800 rounded-md p-4 mb-6">
            <p className="text-center">
              There are no upcoming conferences for the selected categories - enable "Show past conferences" to see previous ones
            </p>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredConferences.map((conference: Conference) => (
            <ConferenceCard
              key={conference.id}
              conference={conference}
              onTagClick={toggleTag}
            />
          ))}
        </div>
      </main>
    </div>
  );
};

export default Index;
