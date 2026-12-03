"use client";

import * as React from "react";
import { PlaceInput, type PlaceOption } from "@/components/app/place-input";

/** City typeahead used by the homepage job search. */
export function HomeLocationInput() {
  const [location, setLocation] = React.useState("");
  return (
    <PlaceInput
      kind="city"
      name="location"
      minQueryLength={1}
      value={location}
      onChange={setLocation}
      onPick={(place: PlaceOption) => setLocation(place.name)}
      placeholder="City or Remote"
      aria-label="Location"
      className="h-12 border-0 bg-transparent pl-10 text-sm shadow-none outline-none ring-0 placeholder:text-muted-foreground focus-visible:ring-0"
    />
  );
}
