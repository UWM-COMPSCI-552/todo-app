import { Socket } from 'socket.io-client';

import { Change } from './Change';
export const PORT = 54181;

export interface ClientToServerEvents {
    propose(change:Change, version:number):void;
}

export interface ServerToClientEvents {
    update(change:Change, version:number):void;
    accept(version:number):void;
    reject(version:number):void;
}

export type ClientSocket = Socket<ServerToClientEvents, ClientToServerEvents>;