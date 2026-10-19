import { useLayoutEffect } from "react";
import { useLocation } from "react-router-dom";
/**
 * ScrollToTop component ensures that on every page or tab navigation,
 * the window, document, and layout content containers always start cleanly from the top (0, 0).
 */
export default function ScrollToTop() {
    const location = useLocation();
    useLayoutEffect(() => {
        const resetScroll = () => {
            // 1. Primary browser window scroll
            try {
                window.scrollTo({ top: 0, left: 0, behavior: "instant" });
            }
            catch {
                window.scrollTo(0, 0);
            }
            // 2. Standard document elements
            if (document.documentElement) {
                document.documentElement.scrollTop = 0;
                document.documentElement.scrollLeft = 0;
            }
            if (document.body) {
                document.body.scrollTop = 0;
                document.body.scrollLeft = 0;
            }
            // 3. Layout containers
            const containers = document.querySelectorAll(".main-content, .layout-body, .app-layout, .dashboard-wrapper, .page-content, #root");
            containers.forEach((container) => {
                if (container) {
                    container.scrollTop = 0;
                    container.scrollLeft = 0;
                }
            });
        };
        resetScroll();
        // Re-verify on animation frame and short timeout in case dynamic content shifts the height
        const rafId = requestAnimationFrame(resetScroll);
        const timerId = setTimeout(resetScroll, 50);
        return () => {
            cancelAnimationFrame(rafId);
            clearTimeout(timerId);
        };
    }, [location.pathname, location.search, location.key]);
    return null;
}
