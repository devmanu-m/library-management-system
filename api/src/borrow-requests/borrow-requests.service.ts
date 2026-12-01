import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BorrowRequest, BorrowStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateBorrowRequestDto } from './dto/create-borrow-request.dto';
import { UpdateBorrowRequestDto } from './dto/update-borrow-request.dto';
import { calculateFine } from './fine-calculator';

export const FINE_RATE_PER_DAY = 0.5; // charged for each late day
const LOAN_DAYS = 14;
const DAY_MS = 24 * 60 * 60 * 1000;

// The only status changes a librarian may make
const TRANSITIONS: Record<BorrowStatus, BorrowStatus[]> = {
  [BorrowStatus.PENDING]: [BorrowStatus.APPROVED, BorrowStatus.REJECTED],
  [BorrowStatus.APPROVED]: [BorrowStatus.CHECKED_OUT, BorrowStatus.REJECTED],
  [BorrowStatus.CHECKED_OUT]: [BorrowStatus.RETURNED],
  [BorrowStatus.REJECTED]: [],
  [BorrowStatus.RETURNED]: [],
};

// A patron may not have two open requests for the same book
const OPEN_STATUSES: BorrowStatus[] = [
  BorrowStatus.PENDING,
  BorrowStatus.APPROVED,
  BorrowStatus.CHECKED_OUT,
];

const include = {
  user: { select: { id: true, email: true, name: true } },
  book: { select: { id: true, title: true, author: true } },
} satisfies Prisma.BorrowRequestInclude;

@Injectable()
export class BorrowRequestsService {
  constructor(private readonly prisma: PrismaService) {}

  // POST: one request per book on the reading list
  async create(userId: number, dto: CreateBorrowRequestDto) {
    const books = await this.prisma.book.findMany({ where: { id: { in: dto.bookIds } } });
    const found = new Set(books.map((book) => book.id));
    const missing = dto.bookIds.filter((id) => !found.has(id));
    if (missing.length > 0) {
      throw new NotFoundException(`Books not found: ${missing.join(', ')}`);
    }

    const open = await this.prisma.borrowRequest.findMany({
      where: { userId, bookId: { in: dto.bookIds }, status: { in: OPEN_STATUSES } },
      select: { bookId: true },
    });
    if (open.length > 0) {
      const ids = open.map((request) => request.bookId).join(', ');
      throw new ConflictException(`You already have an open request for book(s): ${ids}`);
    }

    return this.prisma.$transaction(
      dto.bookIds.map((bookId) =>
        this.prisma.borrowRequest.create({ data: { userId, bookId }, include }),
      ),
    );
  }

  // GET /borrow-requests/mine: a patron's own requests
  findMine(userId: number) {
    return this.prisma.borrowRequest.findMany({
      where: { userId },
      include,
      orderBy: { requestedAt: 'desc' },
    });
  }

  // GET /borrow-requests: the librarian's list, optionally filtered by status
  async findAll(status: string | undefined, page: number, limit: number) {
    const allowed = Object.values(BorrowStatus) as string[];
    if (status !== undefined && !allowed.includes(status)) {
      throw new BadRequestException(`status must be one of: ${allowed.join(', ')}`);
    }

    const where: Prisma.BorrowRequestWhereInput = status ? { status: status as BorrowStatus } : {};

    const [data, total] = await this.prisma.$transaction([
      this.prisma.borrowRequest.findMany({
        where,
        include,
        orderBy: { requestedAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.borrowRequest.count({ where }),
    ]);

    return { data, meta: { total, page, limit, totalPages: Math.ceil(total / limit) } };
  }

  // PATCH: a librarian moves a request to its next status
  async updateStatus(id: number, dto: UpdateBorrowRequestDto) {
    const request = await this.prisma.borrowRequest.findUnique({ where: { id } });
    if (!request) {
      throw new NotFoundException(`Borrow request ${id} not found`);
    }

    if (!TRANSITIONS[request.status].includes(dto.status)) {
      throw new BadRequestException(
        `A ${request.status} request cannot be changed to ${dto.status}`,
      );
    }

    if (dto.status === BorrowStatus.CHECKED_OUT) {
      return this.checkOut(request, dto);
    }
    if (dto.status === BorrowStatus.RETURNED) {
      return this.returnBook(request, dto);
    }

    return this.prisma.borrowRequest.update({
      where: { id },
      data: { status: dto.status },
      include,
    });
  }

  private checkOut(request: BorrowRequest, dto: UpdateBorrowRequestDto) {
    const dueDate = dto.dueDate
      ? new Date(dto.dueDate)
      : new Date(Date.now() + LOAN_DAYS * DAY_MS);

    return this.prisma.$transaction(async (tx) => {
      // Take a copy only if one is left; the check and the change are one step
      const taken = await tx.book.updateMany({
        where: { id: request.bookId, copiesAvailable: { gt: 0 } },
        data: { copiesAvailable: { decrement: 1 } },
      });
      if (taken.count === 0) {
        throw new ConflictException('No copies of this book are available');
      }
      return tx.borrowRequest.update({
        where: { id: request.id },
        data: { status: BorrowStatus.CHECKED_OUT, dueDate },
        include,
      });
    });
  }

  private returnBook(request: BorrowRequest, dto: UpdateBorrowRequestDto) {
    if (!request.dueDate) {
      throw new BadRequestException('This request has no due date');
    }
    const returnedAt = dto.returnedAt ? new Date(dto.returnedAt) : new Date();
    // Late returns get a fine; on-time returns get 0
    const fineAmount = calculateFine(request.dueDate, returnedAt, FINE_RATE_PER_DAY);

    return this.prisma.$transaction(async (tx) => {
      await tx.book.update({
        where: { id: request.bookId },
        data: { copiesAvailable: { increment: 1 } },
      });
      return tx.borrowRequest.update({
        where: { id: request.id },
        data: { status: BorrowStatus.RETURNED, returnedAt, fineAmount },
        include,
      });
    });
  }
}