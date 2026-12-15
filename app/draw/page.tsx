"use client";

import { nanoid } from 'nanoid';
import { io } from 'socket.io-client';

import { Shape } from '@/src/Shape';
import { Stroke } from '@/src/Stroke';
import { Point } from '@/src/Point';
import { Rectangle } from '@/src/Rectangle';

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

import { Button, CloseButton, Dialog, Field, HStack, Input, NativeSelect, Portal, Text, VStack } from '@chakra-ui/react';
import { Provider } from '@/components/ui/provider';
import { Toaster, toaster } from '@/src/components/ui/toaster';
import { drawingFromJSON } from '@/src/Drawing';
import { AbstractChange, AddShape, Change, newAddShape, newShape, NoChange } from '@/src/Change';
import { ClientSocket, PORT } from '@/src/connection';

export interface Tool {
    down(p : Point) : void;
    drag(p : Point) : void;
    up(p : Point) : Change;
}

type Drawing = Array<Shape>;

interface Settings {
    color : string;
}

type SetShapeArray = ((_: Shape[]) => void) & ((_: (_:Shape[]) => Shape[]) => void);

class StrokeTool implements Tool {
    private str : Stroke = new Stroke();
    private setDrawing : SetShapeArray;
    private setSelected : SetShapeArray;
    private ctx : CanvasRenderingContext2D;
    private settings : Settings;

    constructor(setDrawing : SetShapeArray, setSelected : SetShapeArray, ctx : CanvasRenderingContext2D, settings : Settings) {
        this.setDrawing = setDrawing;
        this.setSelected = setSelected;
        this.ctx = ctx;
        this.settings = settings;
    }

    down(p : Point) {
        this.str = new Stroke(this.settings.color);
        this.str.add(p);
        this.ctx.strokeStyle = this.settings.color;
        this.ctx.beginPath();
        this.ctx.moveTo(p.getX(), p.getY());
    }

    drag(p : Point) {
        this.str.add(p);
        this.ctx.lineTo(p.getX(), p.getY());
        this.ctx.stroke();
        this.ctx.beginPath();
        this.ctx.moveTo(p.getX(), p.getY());
    }

    up(p : Point) : Change {
        // this.ctx.closePath();
        this.ctx.lineTo(p.getX(), p.getY());
        this.ctx.stroke();
        this.setSelected([this.str]);
        return new AddShape(this.str);
    }
}

class RectangleTool implements Tool {
    private str : Rectangle = new Rectangle(new Point(0,0),0,0,"black");
    private setDrawing : SetShapeArray;
    private setSelected : SetShapeArray;
    private ctx : CanvasRenderingContext2D;
    private initial : Point = new Point(0,0);
    private settings : Settings;

    constructor(setDrawing: SetShapeArray, setSelected : SetShapeArray, ctx : CanvasRenderingContext2D, settings : Settings) {
        this.setDrawing = setDrawing;
        this.setSelected = setSelected;
        this.ctx = ctx;
        this.settings = settings;
    }
    
    down(p : Point) {
        this.str = new Rectangle(p,0,0,this.settings.color);
        this.str.draw(this.ctx);
        this.initial = p;
    }

    drag(p : Point) {
        this.str.setCenter(new Point((this.initial.getX()+p.getX())/2, (this.initial.getY()+p.getY())/2));
        this.str.setWidth(Math.abs(this.initial.getX()-p.getX()));
        this.str.setHeight(Math.abs(this.initial.getY() - p.getY()));
        this.str.draw(this.ctx);
    }

    up(p : Point) {
        this.setSelected([this.str]);
        return new AddShape(this.str);
    }
}

class SelectTool implements Tool {
    private drawing : Drawing;
    private ctx : CanvasRenderingContext2D;
    private initial : Point = new Point(0,0);
    private setSelected : (ss:Shape[]) => void;
    private settings : Settings;

    constructor(drawing : Drawing, setSelected : (ss:Shape[])=>void, ctx : CanvasRenderingContext2D, settings : Settings) {
        this.drawing = drawing;
        this.setSelected = setSelected;
        this.ctx = ctx;
        this.settings = settings;
    }

    down(p: Point): void {
        console.log("select mouse down");
        this.initial = p;
    }

    drag(p: Point): void {
        this.ctx.strokeStyle = "black";
        this.ctx.setLineDash([2,2,1,3]);
        const x = this.initial.getX();
        const y = this.initial.getY();
        this.ctx.strokeRect(x, y, p.getX()-x, p.getY()-y);
        this.ctx.setLineDash([]);
    }

    up(p: Point): Change {
        const x = this.initial.getX();
        const y = this.initial.getY();
        // TODO: select shapes
        const center = new Point((x+p.getX())/2, (y+p.getY())/2);
        const width = (Math.abs(x-p.getX()));
        const height = (Math.abs(y - p.getY()));
        const rect = {center:{x:center.getX(), y:center.getY()}, width, height};
        this.setSelected(this.drawing.filter((sh) => sh.overlaps(rect)));
        return new NoChange();
    }

}
const MARGIN = 24;
const TOOLHEIGHT = 24;

function getCtx(canvas : null|HTMLCanvasElement) : CanvasRenderingContext2D|null {
    return canvas?.getContext("2d") ?? null;
}

export default function Main() {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const selectRef = useRef<HTMLSelectElement>(null);
    const colorRef = useRef<HTMLInputElement>(null);


    const [width, setWidth] = useState(500);
    const [height, setHeight] = useState(300);
    const [dirty, setDirty] = useState(0);

    const [id, setID] = useState<string>('');
    const [socket, setSocket] = useState<ClientSocket|null>(null);


    const [drawing, setDrawing] = useState<Shape[]>([]);
    const [selected, setSelected] = useState<Shape[]>([]);

    useEffect(() => {
        const hostname = window.location.hostname;
        const protocol = window.location.protocol;
        const did = id === '' ? nanoid() : id;
        const socket = io(`${protocol}//${hostname}:${PORT}/${did}/`) as ClientSocket;
        setSocket(socket);

        socket.on('accept', (v) => {

        });

        socket.on('reject', (v) => {

        })
        socket.on('update', (change, version) => {
            if (typeof change === "object") {
                change = AbstractChange.fromJSON(change);
            }
            // need to change
            setDrawing(change.perform(drawing));
        });

        return () => {
            socket.close();
        }
    },[id]);

    const repaint = useMemo(() => () => {
        const canvas = canvasRef.current;
        const ctx = getCtx(canvas);
        console.log(`in repaint, ctx = ${ctx}.`);
        if (ctx === null) return;
        ctx.reset();
        console.log(`drawing has ${drawing.length} shapes; selected has ${selected.length} shapes`);
        for (const st of drawing) {
            st.draw(ctx,selected.includes(st));
        }
    }, [canvasRef, drawing, selected]);

    useEffect(() => {
        console.log(`using dirty = ${dirty}`);
        repaint();
    }, [dirty]);

    useEffect(() => {
        console.log('setting dirty');
        setDirty(dirty + 1);
    }, [width, height]);

    const nullTool: Tool = {
        down(_: Point) { },
        drag(_: Point) { },
        up(_: Point) { return new NoChange(); }
    };

    const [strokeTool, setStrokeTool] = useState(nullTool);
    const [rectangleTool, setRectangleTool] = useState(nullTool);
    const [selectTool, setSelectTool] = useState(nullTool);

    const [tool, setTool] = useState(nullTool);

    const [settings, setSettings] = useState<Settings>( { color: "black" });

    useEffect(() => {
        const canvas = canvasRef.current;
        console.log('trying to initialize tools');
        const ctx = getCtx(canvas);
        if (ctx === null) return;
        console.log('initializing tools');
        setStrokeTool(new StrokeTool(setDrawing, setSelected, ctx, settings));
        setRectangleTool(new RectangleTool(setDrawing, setSelected, ctx, settings));
        setSelectTool(new SelectTool(drawing, setSelected, ctx, settings));
    }, [drawing, settings, canvasRef]);

    


    useEffect(() => {
        console.log(`adding listeners to ${canvasRef.current}`);
        const canvas = canvasRef.current;
        if (canvas === null) return;

        function getScreenPoint(e: { clientX: number, clientY: number }) {
            const rect = canvas!.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;
            return new Point(x, y);
        }

        function mouseDown (e: MouseEvent) {
            console.log(`mouse down`);
            const p = getScreenPoint(e);
            tool.down(p);
        }

        function mouseMoved(e: MouseEvent) {
            const p = getScreenPoint(e);
            if (e.buttons == 1) {
                tool.drag(p);
            }
        }

        function mouseUp(e: MouseEvent) {
            console.log("mouse up");
            const p = getScreenPoint(e);
            const change = tool.up(p);
            if (socket) socket.emit('propose', change, 0); // XXX: we need to keep track of the version
            setDrawing(change.perform(drawing));
            setDirty(dirty+1);
        }

        canvas.addEventListener('mousedown', mouseDown);
        canvas.addEventListener('mousemove', mouseMoved);
        canvas.addEventListener('mouseup', mouseUp);
        return () => {
            canvas.removeEventListener('mousedown', mouseDown);
            canvas.removeEventListener('mousemove', mouseMoved);
            canvas.removeEventListener('mouseup', mouseUp);
        }
    }, [canvasRef, tool, dirty]);


    useLayoutEffect(() => {
        const canvas = canvasRef.current;
        console.log(`useLayout canvas=${canvas}, window = ${window}`);
        if (canvas === null) return;
        if (window === null) return;
        const action = () => {
            const width = window.innerWidth - MARGIN;
            const height = window.innerHeight - MARGIN - TOOLHEIGHT
            console.log(`changing wndow size <${width}, ${height}>`)
            setWidth(width);
            setHeight(height);
        }
        action();
        window.addEventListener('resize', action);
        return () => {
            window.removeEventListener('resize', action);
        }
    }, [canvasRef]);

        
    useEffect(() => { 
        const select = selectRef.current;
        console.log(`adding selection listeners, with select=${select}`);
        if (select === null) return;
        const selected = () => {
            switch (select.value) {
                default:
                    setTool(nullTool);
                    console.log("selected null");
                    break;
                case "stroke":
                    setTool(strokeTool);
                    console.log('stroke tool compared to null tool = ',strokeTool === nullTool);
                    break;
                case "rectangle":
                    setTool(rectangleTool);
                    console.log("Selected rectangle");
                    break;
                case "select":
                    setTool(selectTool);
                    console.log("Selected select");
                    break;
            }
        };
        selected();
        select.addEventListener('change', selected);
        return () => {
            select.removeEventListener('change', selected);
        }
    },[selectRef, strokeTool, rectangleTool, selectTool]);

    useEffect(() => {
        const color = colorRef.current;
        if (color === null) return;
        const changeColor = () => {
            setSettings({ ...settings, color:color.value });
            for (const sh of selected) {
                console.log('setting color',sh, color.value);
                sh.setStroke(color.value);
            }
            setDirty((x)=>x+1);
        }
        // changeColor();
        color.addEventListener('change', changeColor);
        return () => {
            color.removeEventListener('change', changeColor);
        }
    }, [colorRef, selected]);

    function errorMessage(msg : string) {
        toaster.create({
            title: 'Error',
            description: msg,
            type: 'error'
        });
    }


    const [open, setOpen] = useState(false);
    const [openID, setOpenID] = useState("");

    function doLoad() {
        setOpen(true);
        setOpenID(id);
    }
    async function doLoadReally() {
        console.log("Loading ", openID);
        try {
            const r = await fetch(`/api/draw/${openID}`);
            if (r.ok) {
                const result = await r.json() as unknown;
                console.log('loaded', result);
                const d = drawingFromJSON(result);
                setDrawing(d);
                setID(openID);
                setDirty(dirty+1);
            } else {
                const mesg = await r.text();
                errorMessage("Problem:" + mesg);
            }
        } catch (error) {
            errorMessage(""+error);
        }
    }

    async function doSave() {
        console.log('saving');
        if (id === "") {
            try {
                const response = await fetch('/api/draw', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify(drawing),
                });
                if (response.ok) {
                    const result = await response.json() as unknown;
                    if (typeof result === "object" && result !== null && "id" in result && typeof result.id === "string") {
                        setID(result.id);
                    } else {
                        console.error("didn't get id", result);
                    }
                } else {
                    errorMessage('Could not save');
                }
            } catch (error) {
                console.error(error);
            }
        } else {
            // PUT
            try {
                const response = await fetch(`/api/draw/${id}`, {
                    method: 'PUT',
                    body: JSON.stringify(drawing),
                    headers: {
                        'Content-Type': 'application/json',
                    },
                });
                if (!response.ok) {
                    errorMessage(await response.text());
                }
            } catch { 

            }
        }
    }
    return (
    <Provider>
        <VStack>
            <HStack>
                <Text> {id} </Text>
                <NativeSelect.Root>
                    <NativeSelect.Field placeholder="Select a drawing tool" ref={selectRef}>
                        <option value="select">Select</option>
                        <option value="stroke">Stroke</option>
                        <option value="rectangle">Rectangle</option>
                    </NativeSelect.Field>
                    <NativeSelect.Indicator />
                </NativeSelect.Root>
                <input type="color" ref={colorRef}/>
                <Button onClick={doLoad}>Load</Button>
                <Button onClick={doSave}>Save</Button>
            </HStack>
            <canvas ref={canvasRef} width={width} height={height}></canvas>
        </VStack>
        <Dialog.Root lazyMount open={open} onOpenChange={(x) => setOpen(x.open)}>
            <Portal>
                <Dialog.Positioner>
                    <Dialog.Content>
                        <Dialog.Header>
                            <Dialog.Title>Load a Drawing</Dialog.Title>
                        </Dialog.Header>
                        <Dialog.Body>
                            <Field.Root>
                                <Field.Label>ID for existing drawing</Field.Label>
                                <Input 
                                    placeholder="random ID" 
                                    value={openID}
                                    onChange={(x) => setOpenID(x.target.value)}/>
                            </Field.Root>
                        </Dialog.Body>
                        <Dialog.Footer>
                            <Dialog.ActionTrigger asChild>
                                <Button variant="outline">Cancel</Button>
                            </Dialog.ActionTrigger>
                            <Dialog.ActionTrigger asChild>
                                <Button disabled={openID===""} onClick={doLoadReally}>Load</Button>
                            </Dialog.ActionTrigger>
                        </Dialog.Footer> 
                        <Dialog.CloseTrigger asChild>
                            <CloseButton size="sm" />
                        </Dialog.CloseTrigger>
                    </Dialog.Content>
                </Dialog.Positioner>
            </Portal>
        </Dialog.Root>
        <Toaster/>
    </Provider>
    );
}