import {Drawing} from './Drawing';
import { Shape } from './Shape';

export interface Change {
    perform(d:Drawing) : Drawing;
    undo(d:Drawing) : Drawing;
}

class DeleteShape implements Change {
    index : number;
    removed : Shape|undefined;

    constructor(index : number) {
        this.index = index;
    }

    perform(d:Drawing) : Drawing {
        this.removed = d[this.index];
        return d.toSpliced(this.index,1);
    }

    undo(d:Drawing) : Drawing {
        if (!this.removed) throw new Error("not applied yet");
        return [...d.slice(0,this.index), this.removed, ...d.slice(this.index)];
    }
}
/* Changes:

NewShape
    Shape
ChangeShape
    old: SHape, new:Shape   OR
    index: number, SHape
RemoveShape
    index
*/