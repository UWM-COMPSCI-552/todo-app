import { Drawing } from './Drawing';
import { deepEqual, Shape, ShapeFactory } from './Shape';

export interface Change {
    perform(d:Drawing) : Drawing;
    undo(d:Drawing) : Drawing;
}

export type ChangeBuilder = (x:object) => Change;

export abstract class AbstractChange implements Change {
    abstract perform(d : Drawing) : Drawing;
    abstract undo(d : Drawing) : Drawing;
    
    toJSON() : object {
        return {...this, class:this.constructor.name};
    }

    static factories = new Map<string,ChangeBuilder>();

    public static registerFactory(name : string, b : ChangeBuilder) {
        this.factories.set(name, b);
    }

    static fromJSON(x : unknown) : Change {
        if (typeof x !== "object" || x === null) throw new Error("not change JSON");
        if (!("class" in x) || typeof x.class !== "string") throw new Error("not change JSON, no class");
        const builder = this.factories.get(x.class);
        if (!builder) throw new Error("unknown change: " + x.class);
        return builder(x);
    }
}

export class NoChange extends AbstractChange {
    override perform(d: Drawing): Drawing {
        return d;
    }

    override undo(d: Drawing): Drawing {
        return d;
    }
}
AbstractChange.registerFactory('NoChange', () => new NoChange());

export class DeleteShape extends AbstractChange {
    index : number;
    removed : Shape;

    constructor(index : number, shape:Shape) {
        super();
        this.index = index;
        this.removed = shape;
    }

    perform(d:Drawing) : Drawing {
        if (!deepEqual(this.removed,d[this.index])) throw new Error("bad DeleteChange use");
        return d.toSpliced(this.index,1);
    }

    undo(d:Drawing) : Drawing {
        return [...d.slice(0,this.index), this.removed, ...d.slice(this.index)];
    }
}
AbstractChange.registerFactory("DeleteShape", (x:object) => {
    if (!("index" in x) || typeof x.index !== "number") throw new Error("bad index in DeleteShape");
    if (!("removed" in x)) throw new Error("bad removed in DeleteShape");
    const sh = ShapeFactory.fromJSON(x.removed);
    return new DeleteShape(x.index,sh);
});

export class UndoChange implements Change {
    readonly change : Change;

    constructor(change : Change) {
        this.change = change;
    }

    perform(d : Drawing) : Drawing {
        return this.change.undo(d);
    }

    undo(d : Drawing) : Drawing {
        return this.change.perform(d);
    }
}
AbstractChange.registerFactory("UndoChange", (x:object) => {
    if (!("change" in x)) throw new Error("Bad UndoChange: no change");
    return new UndoChange(AbstractChange.fromJSON(x.change));
})

export function newAddShape(index : number, shape : Shape) {
    return new UndoChange(new DeleteShape(index,shape));
}

export function newShape(drawing : Drawing, shape : Shape) {
    return newAddShape(drawing.length, shape);
}

export class AddShape extends AbstractChange {
    readonly shape: Shape;
    constructor (shape: Shape) {
        super();
        this.shape = shape;
    }

    override perform(d:Drawing) : Drawing {
        return [...d, this.shape];
    }

    override undo(d: Drawing): Drawing {
        const clone = [...d];
        const last = clone.pop();
        if (last === undefined || !deepEqual(last,this.shape)) throw new Error("bad undo of AddShape");
        return clone;
    }
}
AbstractChange.registerFactory('AddShape', (x:object) => {
    if (!("shape" in x)) throw new Error("bad removed in DeleteShape");
    const sh = ShapeFactory.fromJSON(x.shape);
    return new AddShape(sh);
});

export class ReplaceShape implements Change {
    readonly index : number;
    readonly shape1 : Shape;
    readonly shape2 : Shape;

    constructor(index : number, shape1 : Shape, shape2 : Shape) {
        this.index = index;
        this.shape1 = shape1;
        this.shape2 = shape2;
    }

    private static doChange(d : Drawing, index : number, sh1 : Shape, sh2 : Shape) : Drawing {
        if (!deepEqual(sh1,d[index])) throw new Error("bad use of ReplaceShape");
        return d.toSpliced(index,1,sh2);
    }

    perform(d : Drawing) : Drawing {
        return ReplaceShape.doChange(d, this.index, this.shape1, this.shape2);
    }

    undo(d : Drawing) : Drawing {
        return ReplaceShape.doChange(d, this.index, this.shape2, this.shape1);
    }
}
AbstractChange.registerFactory("ReplaceShape", (x:object) => {
    if (!("index" in x) || typeof x.index !== "number") throw new Error("bad index in ReplaceShape");
    if (!("shape1" in x) || !("shape2" in x)) throw new Error("bad shapes in ReplaceShape");
    const sh1 = ShapeFactory.fromJSON(x.shape1);
    const sh2 = ShapeFactory.fromJSON(x.shape2);
    return new ReplaceShape(x.index,sh1,sh2);
});

/* Changes:

NewShape
    Shape
ChangeShape
    old: SHape, new:Shape   OR
    index: number, SHape
RemoveShape
    index
*/