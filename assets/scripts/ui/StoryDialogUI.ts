import { Button, HorizontalTextAlignment, Label, Layout, Node, Sprite, UITransform, VerticalTextAlignment } from 'cc';
import { AudioManager } from '../core/AudioManager';
import { StoryChoice, StoryLine, StoryScript } from '../data/StoryData';
import {
    addBlocker,
    applyPanelSprite,
    destroyChildren,
    drawBox,
    loadSprite,
    makeLabel,
    makeNode,
    UIArt,
    UITheme,
} from './UIHelper';

export class StoryDialogUI {
    readonly root: Node;
    private bgNode: Node;
    private card: Node;
    private titleLbl: Label;
    private locRibbon: Node;
    private locLbl: Label;
    private portraitNode: Node;
    private portraitSprite: Sprite;
    private speakerFallbackPill: Node;
    private speakerFallbackLbl: Label;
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

        // Full-screen sunset canal & glowing lanterns background (04_story_dialog_background.png)
        this.bgNode = makeNode('StoryBg', Math.max(visW, 720), Math.max(visH, 1280), this.root);
        const bgSp = applyPanelSprite(this.bgNode, UIArt.STORY_BG_V2, false);
        bgSp.trim = false;

        // Carved wood + corner brass clasps + trailing ivy parchment frame (04_story_dialog.jpg)
        const cw = 668;
        const ch = 640;
        this.card = makeNode('Card', cw, ch, this.root);
        this.card.setPosition(0, -168, 0);
        const frameSp = applyPanelSprite(this.card, UIArt.STORY_CARD_FRAME_V2, false);
        frameSp.trim = false;

        // Overlapping ornate portrait medallion on upper-left (陈芊芊 uses 04_story_dialog_layer_3.png with built-in nameplate!)
        this.portraitNode = makeNode('Portrait', 202, 247, this.card);
        this.portraitNode.setPosition(-cw / 2 + 128, ch / 2 - 42, 0);
        this.portraitSprite = this.portraitNode.addComponent(Sprite);
        this.portraitSprite.sizeMode = Sprite.SizeMode.CUSTOM;
        this.portraitSprite.type = Sprite.Type.SIMPLE;
        this.portraitSprite.trim = false;
        this.portraitNode.active = false;

        // Fallback terracotta speaker nameplate pill (used for 青禾 or non-陈芊芊 speakers)
        this.speakerFallbackPill = makeNode('SpeakerPill', 164, 42, this.card);
        this.speakerFallbackPill.setPosition(-cw / 2 + 128, ch / 2 - 140, 0);
        drawBox(this.speakerFallbackPill, 164, 42, '#BA6343', '#6E3520', 14, 2.0);
        this.speakerFallbackLbl = makeLabel(
            this.speakerFallbackPill,
            '',
            19,
            '#FFF5DD',
            148,
            32,
            HorizontalTextAlignment.CENTER,
            false,
            '#5C2816',
            1.4
        );
        this.speakerFallbackPill.active = false;

        // Story title right of portrait (matches 04_story_dialog_layer_4.png)
        this.titleLbl = makeLabel(this.card, '山海小记', 24, UITheme.COL_WOOD_DARK, 360, 36, HorizontalTextAlignment.LEFT);
        this.titleLbl.getComponent(UITransform)!.setContentSize(360, 36);
        this.titleLbl.node.setPosition(104, ch / 2 - 78, 0);

        // Location parchment ribbon badge
        this.locRibbon = makeNode('LocRibbon', 184, 48, this.card);
        this.locRibbon.setPosition(cw / 2 - 134, ch / 2 - 126, 0);
        const ribSp = applyPanelSprite(this.locRibbon, UIArt.STORY_RIBBON_LOC_V2, false);
        ribSp.trim = false;
        this.locLbl = makeLabel(this.locRibbon, '', 16, '#4A2B12', 140, 28, HorizontalTextAlignment.CENTER);
        this.locLbl.getComponent(UITransform)!.setContentSize(132, 26);
        this.locLbl.node.setPosition(0, 3, 0);

        // Action/stage direction text
        this.actionLbl = makeLabel(this.card, '', 15, '#7A5434', 360, 28, HorizontalTextAlignment.LEFT);
        this.actionLbl.getComponent(UITransform)!.setContentSize(360, 28);
        this.actionLbl.node.setPosition(104, ch / 2 - 166, 0);

        // Main dialogue text (large, readable 20px, strict width & wrap!)
        const textW = cw - 110;
        this.textLbl = makeLabel(this.card, '', 20, '#3D2616', textW, 136, HorizontalTextAlignment.LEFT, true);
        this.textLbl.enableWrapText = true;
        this.textLbl.overflow = Label.Overflow.CLAMP;
        this.textLbl.verticalAlign = VerticalTextAlignment.TOP;
        this.textLbl.lineHeight = 32;
        const tui = this.textLbl.node.getComponent(UITransform)!;
        tui.setAnchorPoint(0.5, 1);
        tui.setContentSize(textW, 136);
        this.textLbl.node.setPosition(0, ch / 2 - 208, 0);

        // Paw-and-leaf choice buttons container
        this.choicesContainer = makeNode('Choices', cw - 82, 168, this.card);
        this.choicesContainer.setPosition(0, -104, 0);
        const cl = this.choicesContainer.addComponent(Layout);
        cl.type = Layout.Type.VERTICAL;
        cl.spacingY = 12;
        this.choicesContainer.active = false;

        // Bottom-left remaining lines indicator
        this.progressLbl = makeLabel(this.card, '', 15, '#7A5434', 200, 28, HorizontalTextAlignment.LEFT);
        this.progressLbl.getComponent(UITransform)!.setContentSize(200, 28);
        this.progressLbl.node.setPosition(-cw / 2 + 156, -ch / 2 + 78, 0);

        // Golden leaf-trimmed continue button (04_story_dialog_layer_4.png)
        const nbNode = makeNode('NextBtn', 186, 72, this.card);
        nbNode.setPosition(cw / 2 - 144, -ch / 2 + 80, 0);
        const nbSp = applyPanelSprite(nbNode, UIArt.STORY_BTN_NEXT_V2, false);
        nbSp.trim = false;
        const nbLbl = makeLabel(nbNode, '继续 ▶', 20, '#4A2609', 132, 34, HorizontalTextAlignment.CENTER);
        nbLbl.getComponent(UITransform)!.setContentSize(132, 34);
        nbLbl.node.setPosition(0, 2, 0);
        const nbBtn = nbNode.addComponent(Button);
        nbBtn.transition = Button.Transition.SCALE;
        nbBtn.zoomScale = 0.94;
        nbNode.on(Button.EventType.CLICK, () => this.advance());
        this.nextBtn = { node: nbNode, label: nbLbl };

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
        if (script.location) {
            this.locRibbon.active = true;
            this.locLbl.string = `📍 ${script.location}`;
        } else {
            this.locRibbon.active = false;
        }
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
        const ui = this.portraitNode.getComponent(UITransform)!;
        if (speaker.includes('陈芊芊')) {
            this.portraitNode.active = true;
            this.speakerFallbackPill.active = false;
            ui.setContentSize(202, 247);
            this.portraitNode.setPosition(-206, 278, 0);
            loadSprite(this.portraitSprite, UIArt.STORY_PORTRAIT_CHEN_V2, false);
        } else if (speaker.includes('青禾')) {
            this.portraitNode.active = true;
            this.speakerFallbackPill.active = true;
            this.speakerFallbackLbl.string = '青禾';
            ui.setContentSize(156, 156);
            this.portraitNode.setPosition(-206, 286, 0);
            loadSprite(this.portraitSprite, UIArt.PORTRAIT_QINGHE_V2, false);
        } else {
            this.portraitNode.active = false;
            if (speaker) {
                this.speakerFallbackPill.active = true;
                this.speakerFallbackLbl.string = speaker;
            } else {
                this.speakerFallbackPill.active = false;
            }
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
            this.actionLbl.string = '旁白';
            this.actionLbl.node.setPosition(-98, 154, 0);
        } else {
            this.actionLbl.string = act ? `[${act}]` : '';
            this.actionLbl.node.setPosition(104, 154, 0);
        }
        this.textLbl.string = line.text || '';
        this.textLbl.updateRenderData(true);
        this.nextBtn.node.active = true;
        this.nextBtn.label.string = this.queue.length === 0 && (this.choices.length === 0 || this.choiceShown) ? '完成' : '继续 ▶';
        this.progressLbl.string = this.queue.length > 0 ? `剩余 ${this.queue.length} 句` : '';
    }

    private presentChoices(): void {
        this.choiceShown = true;
        this.nextBtn.node.active = false;
        this.clearChoices();
        this.choicesContainer.active = true;
        for (const ch of this.choices) {
            const btnNode = makeNode('ChoiceBtn', 576, 76, this.choicesContainer);
            const sp = applyPanelSprite(btnNode, UIArt.STORY_BTN_CHOICE_V2, false);
            sp.trim = false;
            const lbl = makeLabel(btnNode, `「${ch.label}」`, 17, '#3D2616', 468, 44, HorizontalTextAlignment.CENTER);
            lbl.getComponent(UITransform)!.setContentSize(468, 44);
            lbl.overflow = Label.Overflow.SHRINK;
            lbl.node.setPosition(0, 1, 0);
            const btn = btnNode.addComponent(Button);
            btn.transition = Button.Transition.SCALE;
            btn.zoomScale = 0.96;
            btnNode.on(Button.EventType.CLICK, () => {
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
