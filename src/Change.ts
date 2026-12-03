import {Drawing} from './Drawing';

export interface Change {
    perform(d:Drawing) : Drawing;
    undo(d:Drawing) : Drawing;
}

class DeleteShape implements Change {
    index : number;
    constructor(index : number) {
        this.index = index;
    }

    perform(d:Drawing) : Drawing {
        return d.toSpliced(this.index,1);
    }

    undo(d:Drawing) : Drawing {
        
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