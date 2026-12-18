import { Button, HorizontalTextAlignment, Label, Layout, Node } from 'cc';
import { AudioManager } from '../core/AudioManager';
import { StoryChoice, StoryLine, StoryScript } from '../data/StoryData';
import { addBlocker, drawBox, makeButton, makeLabel, makeNode, UITheme } from './UIHelper';

export class StoryDialogUI {
    readonly root: Node;
    private titleLbl: Label;
    private locLbl: Label;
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
    private onFinished: (tag: string) => void;

    constructor(parent: Node, onFinished: (tag: string) => void) {
        this.onFinished = onFinished;
        this.root = makeNode('StoryDialog', 1280, 720, parent);
        addBlocker(this.root);
        drawBox(this.root, 1280, 720, '#1A0F06C8', '#00000000', 0, 0);

        const card = makeNode('Card', 760, 340, this.root);
        card.setPosition(0, -40, 0);
        drawBox(card, 760, 340, UITheme.COL_PANEL, UITheme.COL_WOOD, 16, 3, 4);

        this.titleLbl = makeLabel(card, '山海小记', 18, UITheme.COL_WOOD_DARK, 460, 28, HorizontalTextAlignment.LEFT);
        this.titleLbl.node.setPosition(-120, 140, 0);

        this.locLbl = makeLabel(card, '', 13, UITheme.COL_INKS, 240, 24, HorizontalTextAlignment.RIGHT);
        this.locLbl.node.setPosition(230, 140, 0);

        this.speakerNode = makeNode('SpeakerPill', 140, 30, card);
        this.speakerNode.setPosition(-280, 96, 0);
        drawBox(this.speakerNode, 140, 30, UITheme.COL_PERSIM, UITheme.COL_PERSIM_DARK, 10, 2);
        this.speakerLbl = makeLabel(this.speakerNode, '', 14, '#FFFFFF', 130, 26, HorizontalTextAlignment.CENTER);

        this.actionLbl = makeLabel(card, '', 13, UITheme.COL_INKS, 480, 26, HorizontalTextAlignment.LEFT);
        this.actionLbl.node.setPosition(55, 96, 0);

        this.textLbl = makeLabel(card, '', 17, UITheme.COL_INK, 690, 120, HorizontalTextAlignment.LEFT, true);
        this.textLbl.node.setPosition(0, 18, 0);

        this.choicesContainer = makeNode('Choices', 690, 140, card);
        this.choicesContainer.setPosition(0, -58, 0);
        const cl = this.choicesContainer.addComponent(Layout);
        cl.type = Layout.Type.VERTICAL;
        cl.spacingY = 8;
        this.choicesContainer.active = false;

        this.progressLbl = makeLabel(card, '', 12, UITheme.COL_INKS, 200, 24, HorizontalTextAlignment.LEFT);
        this.progressLbl.node.setPosition(-250, -135, 0);

        const nb = makeButton(card, 140, 40, '继续 ▸', 'prime', 15, () => this.advance());
        nb.node.setPosition(280, -132, 0);
        this.nextBtn = { node: nb.node, label: nb.label };

        this.root.active = false;
    }

    get visible(): boolean {
        return this.root.active;
    }

    startScript(script: StoryScript, completeTag = ''): void {
        this.completeTag = completeTag;
        this.titleLbl.string = script.title || '山海小记';
        this.locLbl.string = script.location ? `· ${script.location}` : '';
        this.queue = (script.lines || []).map((l) => ({ ...l }));
        this.choices = (script.choices || []).map((c) => ({ label: c.label, reply: (c.reply || []).map((r) => ({ ...r })) }));
        this.postLines = (script.post_lines || []).map((l) => ({ ...l }));
        this.choiceShown = false;
        this.clearChoices();
        this.root.active = true;
        this.showNextLine();
    }

    private clearChoices(): void {
        this.choicesContainer.removeAllChildren();
        this.choicesContainer.active = false;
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
            return;
        }

        const line = this.queue.shift()!;
        const sp = line.speaker || '';
        const act = line.action || '';
        if (!sp) {
            this.speakerNode.active = false;
            this.actionLbl.string = '旁白';
            this.actionLbl.node.setPosition(-110, 96, 0);
        } else {
            this.speakerNode.active = true;
            this.speakerLbl.string = sp;
            this.actionLbl.string = act ? `[${act}]` : '';
            this.actionLbl.node.setPosition(55, 96, 0);
        }
        this.textLbl.string = line.text || '';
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
            makeButton(this.choicesContainer, 680, 38, `「${ch.label}」`, 'ghost', 14, () => {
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
