// What this version is and where updating stands, in a popover from the
// sidebar's corner, which the menu's Check for Updates opens too.
import { CircleArrowUp } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import icon from "../../assets/icon.svg";
import { Button } from "@/components/button";
import { api, type UpdateStatus } from "@/lib/api";

/** This version (vite.renderer.config.mts). */
declare const VERSION: string;

function said(status: UpdateStatus) {
  switch (status._tag) {
    case "Off":
      return "This copy of Samplary doesn't update itself.";
    case "Idle":
      return null;
    case "Checking":
      return "Checking for updates…";
    case "UpToDate":
      return "Samplary is up to date.";
    case "Ready":
      return `Samplary ${status.version} is ready.`;
    case "Failed":
      return `Couldn't update: ${status.reason}`;
  }
}

export function Updates() {
  const [status, setStatus] = useState<UpdateStatus>({ _tag: "Idle" });
  const popover = useRef<HTMLDivElement>(null);
  useEffect(() => api.watchUpdateStatus(setStatus), []);
  useEffect(() => api.watchUpdatesShown(() => popover.current?.showPopover()), []);
  const message = said(status);
  return (
    <>
      <button
        title="Updates"
        popoverTarget="updates"
        style={{ anchorName: "--updates" }}
        className="flex size-7 items-center justify-center rounded-md text-faint-foreground hover:bg-accent hover:text-foreground"
      >
        <CircleArrowUp className="size-4" />
      </button>
      <div
        ref={popover}
        id="updates"
        popover="auto"
        style={{ positionAnchor: "--updates" }}
        className="inset-auto m-0 mt-1.5 w-80 rounded-xl border bg-background/95 p-4 text-[13px] text-foreground shadow-floating backdrop-blur [position-area:bottom_span-right]"
      >
        <div className="flex items-center gap-3">
          <img src={icon} alt="" className="-m-1 size-12" />
          <div className="min-w-0 flex-1">
            <div className="font-medium">Samplary</div>
            <div className="text-xs text-muted-foreground">Version {VERSION}</div>
          </div>
          {status._tag === "Ready" ? (
            <Button onClick={() => void api.installUpdate()}>restart to update</Button>
          ) : (
            status._tag !== "Off" && (
              <Button
                disabled={status._tag === "Checking"}
                onClick={() => void api.checkForUpdates()}
              >
                check for updates
              </Button>
            )
          )}
        </div>
        {message && <p className="mt-3 text-xs text-muted-foreground">{message}</p>}
      </div>
    </>
  );
}
