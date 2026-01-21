import { Injectable } from '@nestjs/common';
import { LawsuitRepository } from '../repositories/lawsuit.repository';
import { LawsuitMapper } from '../mappers/lawsuit.mapper';
import { LawsuitSummaryDto } from '../dto/lawsuit-summary.dto';
import { LawsuitDetailDto } from '../dto/lawsuit-detail.dto';
import { NotFoundError } from 'src/shared/errors/api-error';
import { CursorPaginatedResponseDto } from 'src/shared/pagination/cursor-paginated-response.dto';
import { GetLawsuitsQueryDto } from '../dto/get-lawsuits-query.dto';
import { CursorEncoder } from 'src/shared/pagination/cursor-encoder';

@Injectable()
export class LawsuitService {
    constructor(private readonly lawsuitRepository: LawsuitRepository) { }

    async findAll(
        query: GetLawsuitsQueryDto,
    ): Promise<CursorPaginatedResponseDto<LawsuitSummaryDto>> {
        const { q, tribunal, grau, cursor, limit = 20 } = query;

        const degreeFromQuery = this.extractDegreeFromQuery(q);
        const effectiveDegree = grau || degreeFromQuery;
        const textQuery = degreeFromQuery ? undefined : q;
        const lawsuitsRaw = this.lawsuitRepository.search(textQuery, tribunal, undefined);
        let itemsDto = lawsuitsRaw.map((l) => LawsuitMapper.toSummary(l));
        if (effectiveDegree) {
            const degreeUpper = effectiveDegree.trim().toUpperCase();
            itemsDto = itemsDto.filter((dto) => {
                return dto.grauAtual?.toUpperCase() === degreeUpper;
            });
        }

        const { items, nextCursor } = this.paginateDtos(itemsDto, cursor, limit);

        return new CursorPaginatedResponseDto(items, nextCursor);
    }

    private extractDegreeFromQuery(query?: string): string | null {
        if (!query) {
            return null;
        }

        const trimmed = query.trim();
        const degreeMatch = trimmed.match(/^g(\d+)$/i);
        if (degreeMatch) {
            return `G${degreeMatch[1]}`;
        }

        return null;
    }

    private paginateDtos<T extends { numeroProcesso: string }>(
        dtos: T[],
        cursor: string | undefined,
        limit: number,
    ): { items: T[]; nextCursor: string | null } {
        const validLimit = Math.max(1, Math.min(limit, 100));
        let startIndex = 0;

        if (cursor) {
            try {
                const decodedCursor = CursorEncoder.decode(cursor);
                const cursorIndex = dtos.findIndex(
                    (dto) => dto.numeroProcesso === decodedCursor,
                );
                startIndex = cursorIndex >= 0 ? cursorIndex + 1 : 0;
            } catch (error) {
                startIndex = 0;
            }
        }

        const endIndex = startIndex + validLimit;
        const items = dtos.slice(startIndex, endIndex);
        const hasNext = endIndex < dtos.length;
        const nextCursor =
            hasNext && items.length > 0
                ? CursorEncoder.encode(items[items.length - 1].numeroProcesso)
                : null;

        return { items, nextCursor };
    }

    async findByCaseNumber(numeroProcesso: string): Promise<LawsuitDetailDto> {
        const lawsuit = this.lawsuitRepository.findByCaseNumber(numeroProcesso);

        if (!lawsuit) {
            throw new NotFoundError(
                `Lawsuit with number ${numeroProcesso} not found`,
            );
        }

        return LawsuitMapper.toDetail(lawsuit);
    }
}