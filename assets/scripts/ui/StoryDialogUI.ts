import { HorizontalTextAlignment, Label, Layout, Node, Sprite, UITransform, VerticalTextAlignment } from 'cc';
import { AudioManager } from '../core/AudioManager';
import { StoryChoice, StoryLine, StoryScript } from '../data/StoryData';
import {
    addBlocker,
    applyPanelSprite,
    destroyChildren,
    drawBox,
    loadSprite,
    makeButton,
    makeLabel,
    makeNode,
    UIArt,
    UITheme,
} from './UIHelper';

export class StoryDialogUI {
    readonly root: Node;
    private card: Node;
    private titleLbl: Label;
    private locLbl: Label;
    private portraitNode: Node;
    private portraitSprite: Sprite;
    private speakerNode: Node;
    private speakerLbl: Label;
    private actionLbl: Label;
    private textLbl: Label;
    private progressLbl: Label;
    private nextBtn: { node: Node; label: Label };
    private choicesContainer: Node;

    private queue: StoryLine[] = [];
    private choices: StoryChoice[] = [];
    private postLines: StoryLine[] = [];
    private choiceShown = false;
    private completeTag = '';
    private pending: Array<{ script: StoryScript; tag: string }> = [];
    private onFinished: (tag: string) => void;

    constructor(parent: Node, visW: number, visH: number, onFinished: (tag: string) => void) {
        this.onFinished = onFinished;
        this.root = makeNode('StoryDialog', visW, visH, parent);
        addBlocker(this.root);
        drawBox(this.root, visW, visH, '#26170AB8', '#00000000', 0, 0);

        const cw = 668;
        const ch = 524;
        this.card = makeNode('Card', cw, ch, this.root);
        this.card.setPosition(0, -32, 0);
        applyPanelSprite(this.card, UIArt.PANEL_WOOD, true);

        // Overlapping Ghibli watercolor bust medallion at upper-left
        this.portraitNode = makeNode('Portrait', 132, 132, this.card);
        this.portraitNode.setPosition(-cw / 2 + 96, ch / 2 - 14, 0);
        this.portraitSprite = this.portraitNode.addComponent(Sprite);
        this.portraitSprite.sizeMode = Sprite.SizeMode.CUSTOM;
        this.portraitNode.active = false;

        this.titleLbl = makeLabel(this.card, '山海小记', 21, UITheme.COL_WOOD_DARK, 380, 32, HorizontalTextAlignment.LEFT);
        this.titleLbl.node.setPosition(44, ch / 2 - 52, 0);

        this.locLbl = makeLabel(this.card, '', 14, UITheme.COL_INKS, 220, 26, HorizontalTextAlignment.RIGHT);
        this.locLbl.node.setPosition(cw / 2 - 144, ch / 2 - 82, 0);

        this.speakerNode = makeNode('SpeakerPill', 152, 38, this.card);
        this.speakerNode.setPosition(-cw / 2 + 108, ch / 2 - 96, 0);
        applyPanelSprite(this.speakerNode, UIArt.BTN_DANGER, true);
        this.speakerLbl = makeLabel(this.speakerNode, '', 16, '#FFFDF7', 136, 30, HorizontalTextAlignment.CENTER, false, '#6B1F16', 1.4);

        this.actionLbl = makeLabel(this.card, '', 14, UITheme.COL_INKS, 410, 28, HorizontalTextAlignment.LEFT);
        this.actionLbl.node.setPosition(86, ch / 2 - 114, 0);

        // Fix Bug #2: Strict wrapping & explicit width for Chinese dialogue text
        const textW = cw - 92;
        this.textLbl = makeLabel(this.card, '', 19, UITheme.COL_INK, textW, 140, HorizontalTextAlignment.LEFT, true);
        this.textLbl.enableWrapText = true;
        this.textLbl.overflow = Label.Overflow.RESIZE_HEIGHT;
        this.textLbl.verticalAlign = VerticalTextAlignment.TOP;
        this.textLbl.lineHeight = 30;
        const tui = this.textLbl.node.getComponent(UITransform)!;
        tui.setAnchorPoint(0.5, 1);
        tui.setContentSize(textW, 140);
        this.textLbl.node.setPosition(0, ch / 2 - 148, 0);

        this.choicesContainer = makeNode('Choices', cw - 88, 174, this.card);
        this.choicesContainer.setPosition(0, -104, 0);
        const cl = this.choicesContainer.addComponent(Layout);
        cl.type = Layout.Type.VERTICAL;
        cl.spacingY = 10;
        this.choicesContainer.active = false;

        this.progressLbl = makeLabel(this.card, '', 14, UITheme.COL_INKS, 200, 26, HorizontalTextAlignment.LEFT);
        this.progressLbl.node.setPosition(-cw / 2 + 144, -ch / 2 + 54, 0);

        const nb = makeButton(this.card, 184, 50, '继续 ▸', 'prime', 17, () => this.advance());
        nb.node.setPosition(cw / 2 - 134, -ch / 2 + 56, 0);
        this.nextBtn = { node: nb.node, label: nb.label };

        this.root.active = false;
    }

    get visible(): boolean {
        return this.root.active;
    }

    startScript(script: StoryScript, completeTag = ''): void {
        if (this.root.active) {
            this.pending.push({ script, tag: completeTag });
            return;
        }
        this._beginScript(script, completeTag);
    }

    private _beginScript(script: StoryScript, completeTag = ''): void {
        this.completeTag = completeTag;
        this.titleLbl.string = script.title || '山海小记';
        this.locLbl.string = script.location ? `📍 ${script.location}` : '';
        this.queue = (script.lines || []).map((l) => ({ ...l }));
        this.choices = (script.choices || []).map((c) => ({ label: c.label, reply: (c.reply || []).map((r) => ({ ...r })) }));
        this.postLines = (script.post_lines || []).map((l) => ({ ...l }));
        this.choiceShown = false;
        this.clearChoices();
        this.root.active = true;
        this.showNextLine();
    }

    private clearChoices(): void {
        destroyChildren(this.choicesContainer);
        this.choicesContainer.active = false;
    }

    private updatePortrait(speaker: string): void {
        if (speaker.includes('陈芊芊')) {
            this.portraitNode.active = true;
            loadSprite(this.portraitSprite, UIArt.PORTRAIT_CHEN, false);
        } else if (speaker.includes('青禾')) {
            this.portraitNode.active = true;
            loadSprite(this.portraitSprite, UIArt.PORTRAIT_QINGHE, false);
        } else {
            this.portraitNode.active = false;
        }
    }

    private showNextLine(): void {
        if (this.queue.length === 0) {
            if (this.choices.length > 0 && !this.choiceShown) {
                this.presentChoices();
                return;
            }
            this.root.active = false;
            const tag = this.completeTag;
            this.completeTag = '';
            this.onFinished(tag);
            if (!this.root.active && this.pending.length > 0) {
                const next = this.pending.shift()!;
                this._beginScript(next.script, next.tag);
            }
            return;
        }

        const line = this.queue.shift()!;
        const sp = line.speaker || '';
        const act = line.action || '';
        this.updatePortrait(sp);

        if (!sp) {
            this.speakerNode.active = false;
            this.actionLbl.string = '旁白';
            this.actionLbl.node.setPosition(-102, 148, 0);
        } else {
            this.speakerNode.active = true;
            this.speakerLbl.string = sp;
            this.actionLbl.string = act ? `[${act}]` : '';
            this.actionLbl.node.setPosition(86, 148, 0);
        }
        this.textLbl.string = line.text || '';
        this.textLbl.updateRenderData(true);
        this.nextBtn.node.active = true;
        this.nextBtn.label.string = this.queue.length === 0 && (this.choices.length === 0 || this.choiceShown) ? '完成' : '继续 ▸';
        this.progressLbl.string = this.queue.length > 0 ? `剩余 ${this.queue.length} 句` : '';
    }

    private presentChoices(): void {
        this.choiceShown = true;
        this.nextBtn.node.active = false;
        this.clearChoices();
        this.choicesContainer.active = true;
        for (const ch of this.choices) {
            makeButton(this.choicesContainer, 576, 48, `「${ch.label}」`, 'ghost', 15, () => {
                AudioManager.playClick();
                this.clearChoices();
                for (const r of ch.reply || []) this.queue.push(r);
                for (const p of this.postLines) this.queue.push(p);
                this.postLines = [];
                this.showNextLine();
            });
        }
    }

    advance(): void {
        if (this.choicesContainer.active) return;
        AudioManager.playClick();
        this.showNextLine();
    }
}
