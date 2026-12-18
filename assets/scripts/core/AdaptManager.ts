import { ResolutionPolicy, screen, sys, view } from 'cc';

export interface SafeMetrics {
    visibleW: number;
    visibleH: number;
    topInset: number;
    bottomInset: number;
    capsuleLeftOffset: number;
}

class AdaptManagerImpl {
    metrics: SafeMetrics = {
        visibleW: 720,
        visibleH: 1280,
        topInset: 14,
        bottomInset: 14,
        capsuleLeftOffset: 0,
    };

    refresh(): SafeMetrics {
        if (typeof view.enableRetina === 'function') {
            view.enableRetina(true);
        }
        const frame = screen.windowSize;
        if (!sys.isMobile && sys.platform !== sys.Platform.WECHAT_GAME && frame.width > frame.height) {
            view.setDesignResolutionSize(720, 1280, ResolutionPolicy.SHOW_ALL);
        } else {
            view.setDesignResolutionSize(720, 1280, ResolutionPolicy.FIXED_WIDTH);
        }
        const vs = view.getVisibleSize();
        const visibleW = vs.width > 0 ? vs.width : 720;
        const visibleH = vs.height > 0 ? vs.height : 1280;

        let topInset = 14;
        let bottomInset = 14;
        let capsuleLeftOffset = 0;

        if (sys.platform === sys.Platform.WECHAT_GAME) {
            try {
                const wxApi = (globalThis as unknown as { wx?: any }).wx;
                if (wxApi) {
                    const winInfo = wxApi.getWindowInfo ? wxApi.getWindowInfo() : wxApi.getSystemInfoSync();
                    const winW = Math.max(1, winInfo.windowWidth || 375);
                    const winH = Math.max(1, winInfo.windowHeight || 667);
                    const scaleY = visibleH / winH;
                    const scaleX = visibleW / winW;

                    if (wxApi.getMenuButtonBoundingClientRect) {
                        const cap = wxApi.getMenuButtonBoundingClientRect();
                        if (cap && typeof cap.bottom === 'number') {
                            topInset = Math.max(14, Math.round((cap.bottom + 8) * scaleY));
                            capsuleLeftOffset = Math.max(0, Math.round((winW - cap.left + 8) * scaleX));
                        }
                    }
                    if (winInfo.safeArea && typeof winInfo.safeArea.bottom === 'number') {
                        bottomInset = Math.max(14, Math.round((winH - winInfo.safeArea.bottom + 6) * scaleY));
                    }
                }
            } catch {
                // Fallback to default insets
            }
        } else {
            try {
                const rect = sys.getSafeAreaRect();
                if (rect && rect.height > 0) {
                    const topGap = Math.max(0, visibleH - (rect.y + rect.height));
                    const botGap = Math.max(0, rect.y);
                    topInset = Math.max(14, Math.round(topGap + 10));
                    bottomInset = Math.max(14, Math.round(botGap + 10));
                }
            } catch {
                // Fallback to default insets
            }
        }

        this.metrics = { visibleW, visibleH, topInset, bottomInset, capsuleLeftOffset };
        return this.metrics;
    }

    vibrateLight(): void {
        if (sys.platform !== sys.Platform.WECHAT_GAME) return;
        try {
            const wxApi = (globalThis as unknown as { wx?: any }).wx;
            wxApi?.vibrateShort?.({ type: 'light' });
        } catch {
            // Ignore unsupported vibration
        }
    }
}

export const AdaptManager = new AdaptManagerImpl();
