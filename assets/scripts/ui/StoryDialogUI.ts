import { HorizontalTextAlignment, Label, Layout, Node } from 'cc';
import { AudioManager } from '../core/AudioManager';
import { StoryChoice, StoryLine, StoryScript } from '../data/StoryData';
import { addBlocker, destroyChildren, drawBox, makeButton, makeLabel, makeNode, UITheme } from './UIHelper';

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
    private pending: Array<{ script: StoryScript; tag: string }> = [];
    private onFinished: (tag: string) => void;

    constructor(parent: Node, visW: number, visH: number, onFinished: (tag: string) => void) {
        this.onFinished = onFinished;
        this.root = makeNode('StoryDialog', visW, visH, parent);
        addBlocker(this.root);
        drawBox(this.root, visW, visH, '#26170AB8', '#00000000', 0, 0);

        const cw = 668;
        const ch = 500;
        const card = makeNode('Card', cw, ch, this.root);
        card.setPosition(0, -16, 0);
        drawBox(card, cw, ch, UITheme.COL_PANEL, UITheme.COL_WOOD, 20, 3, 5);

        this.titleLbl = makeLabel(card, '山海小记', 20, UITheme.COL_WOOD_DARK, 410, 30, HorizontalTextAlignment.LEFT);
        this.titleLbl.node.setPosition(-106, ch / 2 - 34, 0);

        this.locLbl = makeLabel(card, '', 14, UITheme.COL_INKS, 210, 26, HorizontalTextAlignment.RIGHT);
        this.locLbl.node.setPosition(206, ch / 2 - 34, 0);

        this.speakerNode = makeNode('SpeakerPill', 156, 36, card);
        this.speakerNode.setPosition(-cw / 2 + 104, ch / 2 - 84, 0);
        drawBox(this.speakerNode, 156, 36, UITheme.COL_PERSIM, UITheme.COL_PERSIM_DARK, 12, 2);
        this.speakerLbl = makeLabel(this.speakerNode, '', 16, '#FFFFFF', 144, 30, HorizontalTextAlignment.CENTER);

        this.actionLbl = makeLabel(card, '', 14, UITheme.COL_INKS, 430, 28, HorizontalTextAlignment.LEFT);
        this.actionLbl.node.setPosition(76, ch / 2 - 84, 0);

        this.textLbl = makeLabel(card, '', 19, UITheme.COL_INK, cw - 56, 180, HorizontalTextAlignment.LEFT, true);
        this.textLbl.node.setPosition(0, 38, 0);

        this.choicesContainer = makeNode('Choices', cw - 56, 174, card);
        this.choicesContainer.setPosition(0, -86, 0);
        const cl = this.choicesContainer.addComponent(Layout);
        cl.type = Layout.Type.VERTICAL;
        cl.spacingY = 10;
        this.choicesContainer.active = false;

        this.progressLbl = makeLabel(card, '', 14, UITheme.COL_INKS, 200, 26, HorizontalTextAlignment.LEFT);
        this.progressLbl.node.setPosition(-cw / 2 + 126, -ch / 2 + 40, 0);

        const nb = makeButton(card, 180, 48, '继续 ▸', 'prime', 17, () => this.advance());
        nb.node.setPosition(cw / 2 - 116, -ch / 2 + 42, 0);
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
        destroyChildren(this.choicesContainer);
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
            if (!this.root.active && this.pending.length > 0) {
                const next = this.pending.shift()!;
                this._beginScript(next.script, next.tag);
            }
            return;
        }

        const line = this.queue.shift()!;
        const sp = line.speaker || '';
        const act = line.action || '';
        if (!sp) {
            this.speakerNode.active = false;
            this.actionLbl.string = '旁白';
            this.actionLbl.node.setPosition(-90, 166, 0);
        } else {
            this.speakerNode.active = true;
            this.speakerLbl.string = sp;
            this.actionLbl.string = act ? `[${act}]` : '';
            this.actionLbl.node.setPosition(76, 166, 0);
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
            makeButton(this.choicesContainer, 606, 46, `「${ch.label}」`, 'ghost', 15, () => {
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
