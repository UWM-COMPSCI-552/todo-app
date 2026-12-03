'use server';
import fs from 'node:fs/promises';
import { drawingFromJSON } from '@/src/Drawing';
import { nanoid, urlAlphabet } from 'nanoid';
import { loadFactories } from '@/src/loadFactories';

function isNanoid(s : string) : boolean {
    const l = nanoid().length;
    let count = 0;
    for (const ch of s) {
        if (++count > l || !urlAlphabet.includes(ch)) {
            return false;
        }
    }
    if (count < l) return false;
    return true;
}

export async function GET(r:Request, props : { params: Promise<{id:string}>}) {
    loadFactories();
    const { id } = (await props.params);
    let status = 200;
    let message = "OK";
    console.log(`GET happened with ${id}`);
    if (isNanoid(id)) {
        try {
            const json = await fs.readFile(`data/${id}.json`,'utf-8');
            return new Response(json, {
                status:200,
                headers: { 'Content-Type': 'application/json'}
            });
        } catch (error) {
            status = 404;
            message = 'no such drawing';
        }
    } else {
        status = 400;
        message = 'bad drawing';
    }
    return new Response(message, {
        status,
        headers: { 'Content-Type': 'text.plain' }
    });
}

export async function PUT(r:Request, props : { params: Promise<{id:string}>}) {
    loadFactories();
    const { id } = (await props.params);
    console.log(`PUT happened with ${id}`);
    const rawDrawing = await r.json();
    let status = 200;
    let message = "OK";
    try {
        const drawing = drawingFromJSON(rawDrawing);
        if (isNanoid(id)) {
            await fs.access(`data/${id}.json`, fs.constants.W_OK);
            await fs.writeFile(`data/${id}.json`, JSON.stringify(drawing), 'utf-8');
        } else {
            status = 400;
            message = "Bad drawing";
        }
    } catch (error) {
        console.log('client error', error);
        status = 404;
        message = "unknown drawing";
    }
    return new Response(message,
        { 
            status,
            headers: { "Content-Type": "text/plain"}
        });
}