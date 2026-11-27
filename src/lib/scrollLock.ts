export interface ScrollLockTarget {
  setLocked: (locked: boolean) => void;
}

export function createScrollLockManager(target: ScrollLockTarget) {
  let activeCount = 0;

  return {
    acquire(): () => void {
      let released = false;
      activeCount += 1;
      if (activeCount === 1) {
        target.setLocked(true);
      }
      return () => {
        if (released) return;
        released = true;
        activeCount = Math.max(0, activeCount - 1);
        if (activeCount === 0) {
          target.setLocked(false);
        }
      };
    },
    getActiveCount(): number {
      return activeCount;
    },
  };
}

let savedBodyOverflow = "";
let savedHtmlOverflow = "";

const browserScrollLockManager = createScrollLockManager({
  setLocked: (locked: boolean) => {
    if (typeof document === "undefined") return;
    if (locked) {
      savedBodyOverflow = document.body.style.overflow;
      savedHtmlOverflow = document.documentElement.style.overflow;
      document.body.style.overflow = "hidden";
      document.documentElement.style.overflow = "hidden";
    } else {
      document.body.style.overflow =
        savedBodyOverflow === "hidden" ? "" : savedBodyOverflow;
      document.documentElement.style.overflow =
        savedHtmlOverflow === "hidden" ? "" : savedHtmlOverflow;
    }
  },
});

export function acquireScrollLock(): () => void {
  return browserScrollLockManager.acquire();
}
