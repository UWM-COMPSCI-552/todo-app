import http from 'http';
import { Server, Socket } from 'socket.io';
import { ClientToServerEvents, PORT, ServerToClientEvents } from '../connection';

import { Drawing } from '../Drawing';
import { Change } from '../Change';

declare global {
  var __drawServer: DrawServer | undefined;
}

export async function getServer() : Promise<DrawServer> {
    if (!globalThis.__drawServer) {
        console.log('Starting draw server...');
        const drawServer = new DrawServer(new http.Server(), PORT);
        globalThis.__drawServer = drawServer;
    }
    return globalThis.__drawServer;
}

export type ServerSocket = Server<ClientToServerEvents,ServerToClientEvents>;
export type ClientSocket = Socket<ClientToServerEvents,ServerToClientEvents>;

export interface DrawingServerInfo {
    drawing: Drawing; // ? DO we need this?
    // what else?
}

export class DrawServer {
    private readonly server : ServerSocket;
    private readonly games : Map<string,DrawingServerInfo> = new Map();

    constructor (webserver : http.Server, port: number) {
        const server = new Server(webserver, {cors:{
            origin: "*",
            credentials: false
        }});
        this.server = server;
        // QUIZ
        server.listen(PORT);
    }

    async shutdown() {
        await this.server.close();
        globalThis.__drawServer = undefined;
    }
}
