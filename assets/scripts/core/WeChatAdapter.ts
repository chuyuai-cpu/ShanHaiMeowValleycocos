import { sys } from 'cc';
import { AudioManager } from './AudioManager';
import { GameState } from './GameState';

/**
 * 微信小游戏运行时适配层（仅在 WECHAT_GAME 平台生效，Web/本地预览零侵入）
 * - 自动开启转发分享菜单与默认分享卡片
 * - 切后台自动存档，切前台恢复音频
 * - 保持屏幕常亮，避免放置种田期间自动熄屏
 */
class WeChatAdapterImpl {
    private initialized = false;

    init(): void {
        if (this.initialized) return;
        this.initialized = true;
        if (sys.platform !== sys.Platform.WECHAT_GAME) return;

        const wxApi = (globalThis as unknown as { wx?: any }).wx;
        if (!wxApi) return;

        try {
            wxApi.showShareMenu?.({
                withShareTicket: true,
                menus: ['shareAppMessage', 'shareTimeline'],
            });
            wxApi.onShareAppMessage?.(() => ({
                title: '山海灵田 · 治愈国风山海种田小游戏',
            }));
            wxApi.onShareTimeline?.(() => ({
                title: '山海灵田 · 开垦灵田，领养山海灵兽',
            }));
        } catch {
            // Ignore unsupported share APIs in older base libraries
        }

        try {
            wxApi.setKeepScreenOn?.({ keepScreenOn: true });
        } catch {
            // Ignore
        }

        try {
            wxApi.onHide?.(() => {
                GameState.saveGame();
            });
            wxApi.onShow?.(() => {
                AudioManager.unlock();
            });
        } catch {
            // Ignore
        }
    }
}

export const WeChatAdapter = new WeChatAdapterImpl();
