import { Injectable, OnModuleInit } from '@nestjs/common';
import * as path from 'path';
import { LawsuitRaw, LawsuitsDataRaw } from '../interfaces/lawsuit-raw.interface';
import { JsonLoader } from 'src/shared/utils/json-loader';
import { CursorEncoder } from 'src/shared/pagination/cursor-encoder';

@Injectable()
export class LawsuitRepository implements OnModuleInit {
    private lawsuits: LawsuitRaw[] = [];

    onModuleInit() {
        // Load JSON file ONLY ONCE on initialization
        const filePath = path.join(process.cwd(), 'data', 'itau.json');
        const data = JsonLoader.load<LawsuitsDataRaw>(filePath);
        this.lawsuits = data.content || [];
    }

    findAll(): LawsuitRaw[] {
        return this.lawsuits;
    }

    findByCaseNumber(numeroProcesso: string): LawsuitRaw | undefined {
        return this.lawsuits.find((l) => l.numeroProcesso === numeroProcesso);
    }

    search(query?: string, tribunal?: string, degree?: string): LawsuitRaw[] {
        let filtered = this.lawsuits;

        if (query) {
            filtered = this.applyTextSearch(filtered, query);
        }

        if (tribunal) {
            filtered = this.filterByTribunal(filtered, tribunal);
        }

        return filtered;
    }

    private applyTextSearch(lawsuits: LawsuitRaw[], query: string): LawsuitRaw[] {
        const queryLower = query.trim().toLowerCase();
        if (queryLower.length === 0) {
            return lawsuits;
        }

        return lawsuits.filter((lawsuit) => {
            if (lawsuit.numeroProcesso.toLowerCase().includes(queryLower)) {
                return true;
            }

            if (lawsuit.siglaTribunal.toLowerCase().includes(queryLower)) {
                return true;
            }

            const allParties = lawsuit.tramitacoes.flatMap((p) => p.partes || []);
            const partyNames = allParties.map((party) => party.nome.toLowerCase());
            if (partyNames.some((name) => name.includes(queryLower))) {
                return true;
            }

            const allClasses = this.extractAllClasses(lawsuit.tramitacoes);
            const allSubjects = this.extractAllSubjects(lawsuit.tramitacoes);

            return (
                allClasses.some((c) => c.toLowerCase().includes(queryLower)) ||
                allSubjects.some((s) => s.toLowerCase().includes(queryLower))
            );
        });
    }

    private filterByTribunal(lawsuits: LawsuitRaw[], tribunal: string): LawsuitRaw[] {
        const tribunalUpper = tribunal.trim().toUpperCase();
        return lawsuits.filter((l) => l.siglaTribunal.toUpperCase() === tribunalUpper);
    }

    private extractAllClasses(proceedings: LawsuitRaw['tramitacoes']): string[] {
        return proceedings.flatMap((p) =>
            (p.classe || []).map((c) => c.descricao).filter(Boolean),
        );
    }

    private extractAllSubjects(proceedings: LawsuitRaw['tramitacoes']): string[] {
        return proceedings.flatMap((p) =>
            (p.assunto || []).map((a) => a.descricao).filter(Boolean),
        );
    }

    paginate(
        lawsuits: LawsuitRaw[],
        cursor: string | undefined,
        limit: number,
    ): { items: LawsuitRaw[]; nextCursor: string | null } {
        const validLimit = Math.max(1, Math.min(limit, 100));
        let startIndex = 0;

        if (cursor) {
            try {
                const decodedCursor = CursorEncoder.decode(cursor);
                const cursorIndex = lawsuits.findIndex(
                    (l) => l.numeroProcesso === decodedCursor,
                );
                startIndex = cursorIndex >= 0 ? cursorIndex + 1 : 0;
            } catch (error) {
                startIndex = 0;
            }
        }

        const endIndex = startIndex + validLimit;
        const items = lawsuits.slice(startIndex, endIndex);
        const hasNext = endIndex < lawsuits.length;
        const nextCursor =
            hasNext && items.length > 0
                ? CursorEncoder.encode(items[items.length - 1].numeroProcesso)
                : null;

        return { items, nextCursor };
    }
}