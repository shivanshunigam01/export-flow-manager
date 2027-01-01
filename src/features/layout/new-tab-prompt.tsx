import { useSyncExternalStore } from "react";
import { ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { blockedTab } from "@/lib/new-tab";

/** Shown when the browser blocks a new tab. */
export function NewTabPrompt() {
  const tab = useSyncExternalStore(blockedTab.subscribe, blockedTab.get, () => null);
  return (
    <Dialog open={!!tab} onOpenChange={(open) => !open && blockedTab.close()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Allow opening in a new tab</DialogTitle>
          <DialogDescription>
            Your browser blocked the new tab. Press “Open in new tab” to open it now.
          </DialogDescription>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          To stop this message, allow pop-ups for this site: click the blocked pop-up icon in the
          address bar, or open the browser’s site settings, and set “Pop-ups and redirects” to
          Allow.
        </p>
        <DialogFooter>
          <Button variant="outline" onClick={() => blockedTab.close()}>
            Cancel
          </Button>
          {/* A real link: browsers allow it even where window.open is blocked. */}
          <Button asChild>
            <a
              href={tab?.url}
              target="_blank"
              rel="opener"
              onClick={() => setTimeout(() => blockedTab.close(), 0)}
            >
              <ExternalLink /> Open in new tab
            </a>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
