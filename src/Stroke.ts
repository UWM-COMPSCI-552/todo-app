import { Point } from './Point';
import { Delta, Rect, SELECT_RADIUS, Shape, ShapeFactory } from './Shape';
// import { writeFile } from 'node:fs/promises';

/**
 * A mutable class representing a sequence of points in a color.
 */
export class Stroke implements Shape {
    private static allStrokes : Array<Stroke> = [];
    private color : string;
    private pointsArray : Array<Point> = [];

    public static getAll() : Array<Stroke> {
        return this.allStrokes; // "this" is not a Stroke.  It is Stroke
    }

    /**
     * Create a stroke with a particular color,
     * which can be changed later.
     * @param color color for this stroke, default "black".
     */
    constructor(color : string = "black") {
        this.color = color;
        Stroke.allStrokes.push(this);
    }

    /** Return an array of rthe points of thie stroke */
    public getPoints() : Array<Point> {
        return [...this.pointsArray];
    }

    /*public points() : Iterable<Point>&Iterator<Point,undefined,unknown> {
        let currentIndex = -1;
        const result : Iterable<Point> & Iterator<Point,undefined,unknown> = {
            next : (b) => {
                ++currentIndex;
                if (currentIndex >= this.pointsArray.length) {
                    return { done: true }
                } else 
                return {
                    value : this.pointsArray[currentIndex],
                    done : false
                };
            },
            [Symbol.iterator] : () => {
                return result;
            },
        };
        return result;
    }*/

    public *points() : Generator<Point,number,undefined|boolean> {
        let removed = 0;
        for (let i = 0; i < this.pointsArray.length; ) {
            if (yield this.pointsArray[i]) {
                // remove the value!
                this.pointsArray.splice(i,1);
                ++removed;
            } else ++i;
        }
        return removed;
    }

    public add(p : Point) : void {
        this.pointsArray.push(p);
    }

    public size() : number {
        return this.pointsArray.length;
    }

    public setStroke(color : string) : void {
        this.color = color;
    }

    /**
     * Get the color.
     * @returns color of this stroke
     */
    public getColor() : string {
        return this.color;
    }

    public move(d : Delta) : void {
        this.pointsArray = this.pointsArray.map((p) => p.move(d.dx,d.dy));
    }
    /*public async write(filename : string) {
        const s = JSON.stringify(this);
        try {
            await writeFile(filename, s, 'utf8');
            console.log("Done!");
            return "Success!";
        } catch (err) {
            return "Error: " + err;
        }
    }*/


    public draw(ctx: CanvasRenderingContext2D, selected?:boolean) : void {
        ctx.beginPath();
        for (const pt of this.pointsArray) {
            const x = pt.getX();
            const y = pt.getY();
            ctx.lineTo(x, y);
            if (selected) {
                ctx.moveTo(x+SELECT_RADIUS, y);
                ctx.arc(x,y,SELECT_RADIUS,0,2*Math.PI);
                ctx.moveTo(x,y);
            }
        }
        ctx.strokeStyle = this.color;
        ctx.stroke();
    }

    public overlaps(r : Rect) : boolean {
        const lox = r.center.x - r.width/2;
        const hix = r.center.x + r.width/2;
        const loy = r.center.y - r.height/2;
        const hiy = r.center.y + r.height/2;
        function inRange(lo : number, hi : number, n : number) {
            return lo <= n && n <= hi;
        }
        for (const pt of this.pointsArray) {
            if (inRange(lox,hix,pt.getX()) && inRange(loy,hiy,pt.getY())) return true;
        }
        return false;
    }

    toJSON() : object {
        return { class:"Stroke", "color": this.color, "points": this.pointsArray.map((p) => p.toJSON()) };
    }

    fromJSON(props : object) {
        if ("color" in props && typeof props.color === "string") {
            this.color = props.color;
        }
        if ("points" in props && Array.isArray(props.points)) {
            this.pointsArray = props.points.map((x:unknown) => Point.fromJSON(x));
        }
    }
}
ShapeFactory.register({ className : "Stroke", create: () => new Stroke()})