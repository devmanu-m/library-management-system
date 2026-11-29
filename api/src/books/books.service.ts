import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateBookDto } from './dto/create-book.dto';
import { UpdateBookDto } from './dto/update-book.dto';

export interface BookQuery {
  genreId?: number;
  search?: string;
  page: number;
  limit: number;
}

@Injectable()
export class BooksService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll({ genreId, search, page, limit }: BookQuery) {
    // Build the where clause only from the filters that were sent
    const where: Prisma.BookWhereInput = {};
    if (genreId) {
      where.genreId = genreId;
    }
    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { author: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [data, total] = await this.prisma.$transaction([
      this.prisma.book.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { id: 'asc' },
        include: { genre: true },
      }),
      this.prisma.book.count({ where }),
    ]);

    return { data, meta: { total, page, limit, totalPages: Math.ceil(total / limit) } };
  }

  async findOne(id: number) {
    const book = await this.prisma.book.findUnique({ where: { id }, include: { genre: true } });
    if (!book) {
      throw new NotFoundException(`Book ${id} not found`);
    }
    return book;
  }

  async create(dto: CreateBookDto) {
    await this.ensureGenreExists(dto.genreId);
    try {
      return await this.prisma.book.create({
        data: {
          title: dto.title,
          author: dto.author,
          isbn: dto.isbn,
          publishedYear: dto.publishedYear ?? new Date().getFullYear(),
          totalCopies: dto.totalCopies,
          copiesAvailable: dto.totalCopies,
          genreId: dto.genreId,
        },
      });
    } catch (error) {
      this.handleDuplicate(error);
      throw error;
    }
  }

  async update(id: number, dto: UpdateBookDto) {
    const book = await this.findOne(id);
    if (dto.genreId !== undefined) {
      await this.ensureGenreExists(dto.genreId);
    }

    const { totalCopies, ...rest } = dto;
    const data: Prisma.BookUncheckedUpdateInput = { ...rest };
    if (totalCopies !== undefined) {
      data.totalCopies = totalCopies;
      data.copiesAvailable = Math.max(book.copiesAvailable + totalCopies - book.totalCopies, 0);
    }

    try {
      return await this.prisma.book.update({ where: { id }, data });
    } catch (error) {
      this.handleDuplicate(error);
      throw error;
    }
  }

  async remove(id: number) {
    await this.findOne(id);
    try {
      return await this.prisma.book.delete({ where: { id } });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') {
        throw new ConflictException('Cannot delete a book that has reviews');
      }
      throw error;
    }
  }

  private async ensureGenreExists(genreId: number) {
    const genre = await this.prisma.genre.findUnique({ where: { id: genreId } });
    if (!genre) {
      throw new NotFoundException(`Genre ${genreId} not found`);
    }
  }

  private handleDuplicate(error: unknown) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new ConflictException('A book with that ISBN already exists');
    }
  }
}