// Updates, through Electron's autoUpdater (Squirrel.Mac) from
// update.electronjs.org, which answers from the repo's GitHub releases. A
// newer release downloads in the background and is installed when the app
// next quits, or at once on a restart.
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as PubSub from "effect/PubSub";
import * as Queue from "effect/Queue";
import * as Schedule from "effect/Schedule";
import * as Stream from "effect/Stream";
import * as SubscriptionRef from "effect/SubscriptionRef";
import { app, autoUpdater } from "electron";

import type { UpdateStatus } from "../shared/contract.ts";

/** Whether this is a Developer ID build (vite.main.config.mts). */
declare const UPDATES: boolean;

export class Updater extends Context.Service<
  Updater,
  {
    readonly status: Stream.Stream<UpdateStatus>;
    /** Looks for a newer version now, unless one is being looked for or is ready. */
    readonly check: Effect.Effect<void>;
    /** Asks the window to show where updating stands, and checks. */
    readonly show: Effect.Effect<void>;
    /** When the window is asked to show it. */
    readonly shown: Stream.Stream<void>;
    /** Quits, installs it and opens the new version. */
    readonly install: Effect.Effect<void>;
  }
>()("samplary/Updater") {}

const FEED = `https://update.electronjs.org/sylophi/samplary/${process.platform}-${process.arch}/${app.getVersion()}`;

/** How a check went, as Squirrel says. */
const outcomes = Stream.callback<UpdateStatus>((queue) => {
  const upToDate = () => Queue.offerUnsafe(queue, { _tag: "UpToDate" });
  const downloaded = (_event: Electron.Event, _notes: string, name: string) =>
    Queue.offerUnsafe(queue, { _tag: "Ready", version: name.replace(/^v/, "") });
  const failed = (error: Error) =>
    Queue.offerUnsafe(queue, { _tag: "Failed", reason: error.message });
  return Effect.acquireRelease(
    Effect.sync(() =>
      autoUpdater
        .on("update-not-available", upToDate)
        .on("update-downloaded", downloaded)
        .on("error", failed),
    ),
    () =>
      Effect.sync(() =>
        autoUpdater
          .off("update-not-available", upToDate)
          .off("update-downloaded", downloaded)
          .off("error", failed),
      ),
  );
});

export const layer = Layer.effect(
  Updater,
  Effect.gen(function* () {
    const enabled = UPDATES && app.isPackaged;
    const status = yield* SubscriptionRef.make<UpdateStatus>({ _tag: enabled ? "Idle" : "Off" });
    const shown = yield* PubSub.unbounded<void>();

    const check = SubscriptionRef.modify(status, (s): [boolean, UpdateStatus] =>
      s._tag === "Off" || s._tag === "Checking" || s._tag === "Ready"
        ? [false, s]
        : [true, { _tag: "Checking" }],
    ).pipe(
      Effect.flatMap((start) =>
        start ? Effect.sync(() => autoUpdater.checkForUpdates()) : Effect.void,
      ),
    );

    if (enabled) {
      yield* Effect.sync(() => {
        // Listened for before the feed is set, which can fail at once, and an
        // error nothing listens for throws.
        autoUpdater.on("error", (error) => console.error("couldn't update:", error.message));
        autoUpdater.setFeedURL({ url: FEED });
      });
      yield* outcomes.pipe(
        Stream.runForEach((s) => SubscriptionRef.set(status, s)),
        Effect.forkScoped,
      );
      // At launch, then hourly.
      yield* check.pipe(Effect.repeat(Schedule.spaced("1 hour")), Effect.forkScoped);
    }

    return Updater.of({
      status: SubscriptionRef.changes(status),
      check,
      show: PubSub.publish(shown, undefined).pipe(Effect.andThen(check)),
      shown: Stream.fromPubSub(shown),
      install: Effect.sync(() => autoUpdater.quitAndInstall()),
    });
  }),
);
