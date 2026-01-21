import { ProceedingRaw } from '../interfaces/lawsuit-raw.interface';

export class ProceedingSelector {
    static selectCurrentProceeding(proceedings: ProceedingRaw[]): ProceedingRaw {
        if (!proceedings || proceedings.length === 0) {
            throw new Error('Empty proceedings list');
        }

        const activeProceedings = proceedings.filter((p) => p.ativo === true);

        if (activeProceedings.length === 0) {
            return proceedings[0];
        }

        const sorted = [...activeProceedings].sort((a, b) => {
            const dateA = a.dataHoraUltimaDistribuicao;
            const dateB = b.dataHoraUltimaDistribuicao;

            if (dateA && dateB) {
                const diff = new Date(dateB).getTime() - new Date(dateA).getTime();
                if (diff !== 0) {
                    return diff;
                }
            } else if (dateA && !dateB) {
                return -1;
            } else if (!dateA && dateB) {
                return 1;
            }

            const degreeA = this.extractDegree(a.grau);
            const degreeB = this.extractDegree(b.grau);
            return degreeB - degreeA;
        });

        return sorted[0];
    }

    private static extractDegree(grau: string | { sigla?: string; numero?: number }): number {
        if (typeof grau === 'object' && grau !== null) {
            if (grau.numero !== undefined) {
                return grau.numero;
            }
            if (grau.sigla) {
                const match = grau.sigla.match(/G(\d+)/);
                return match ? parseInt(match[1], 10) : 0;
            }
            return 0;
        }
        if (typeof grau === 'string') {
            const match = grau.match(/G(\d+)/);
            return match ? parseInt(match[1], 10) : 0;
        }
        return 0;
    }
}