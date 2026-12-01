import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BookingStatus, Prisma, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateBookingDto } from './dto/create-booking.dto';

const MAX_BOOKING_HOURS = 4;
const HOUR_MS = 60 * 60 * 1000;

const include = {
  space: { select: { id: true, name: true, capacity: true } },
  user: { select: { id: true, email: true, name: true } },
} satisfies Prisma.BookingInclude;

@Injectable()
export class BookingsService {
  constructor(private readonly prisma: PrismaService) {}

  listSpaces() {
    return this.prisma.space.findMany({ orderBy: { name: 'asc' } });
  }

  async create(userId: number, dto: CreateBookingDto) {
    const start = new Date(dto.startTime);
    const end = new Date(dto.endTime);

    if (end <= start) {
      throw new BadRequestException('endTime must be after startTime');
    }
    if (start.getTime() < Date.now()) {
      throw new BadRequestException('A booking cannot start in the past');
    }
    if (end.getTime() - start.getTime() > MAX_BOOKING_HOURS * HOUR_MS) {
      throw new BadRequestException(`A booking can be at most ${MAX_BOOKING_HOURS} hours`);
    }

    const space = await this.prisma.space.findUnique({ where: { id: dto.spaceId } });
    if (!space) {
      throw new NotFoundException(`Space ${dto.spaceId} not found`);
    }

    return this.prisma.$transaction(async (tx) => {
      // Lock this space's row, so two requests for the same space run one after the other.
      // Without it, both could pass the check below at the same moment.
      await tx.$queryRaw`SELECT id FROM "Space" WHERE id = ${dto.spaceId} FOR UPDATE`;

      // Conflict check: an existing confirmed booking overlaps when it starts before
      // the new one ends AND ends after the new one starts. Back-to-back is allowed.
      const clash = await tx.booking.findFirst({
        where: {
          spaceId: dto.spaceId,
          status: BookingStatus.CONFIRMED,
          startTime: { lt: end },
          endTime: { gt: start },
        },
      });
      if (clash) {
        throw new ConflictException(
          `${space.name} is already booked from ${clash.startTime.toISOString()} to ${clash.endTime.toISOString()}`,
        );
      }

      return tx.booking.create({
        data: { userId, spaceId: dto.spaceId, startTime: start, endTime: end },
        include,
      });
    });
  }

  findMine(userId: number) {
    return this.prisma.booking.findMany({
      where: { userId },
      include,
      orderBy: { startTime: 'asc' },
    });
  }

  // The librarian's view of every booking
  async findAll(spaceId: number | undefined, status: string | undefined, page: number, limit: number) {
    const allowed = Object.values(BookingStatus) as string[];
    if (status !== undefined && !allowed.includes(status)) {
      throw new BadRequestException(`status must be one of: ${allowed.join(', ')}`);
    }

    const where: Prisma.BookingWhereInput = {};
    if (spaceId) where.spaceId = spaceId;
    if (status) where.status = status as BookingStatus;

    const [data, total] = await this.prisma.$transaction([
      this.prisma.booking.findMany({
        where,
        include,
        orderBy: { startTime: 'asc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.booking.count({ where }),
    ]);

    return { data, meta: { total, page, limit, totalPages: Math.ceil(total / limit) } };
  }

  // The owner or a librarian may cancel; a cancelled booking frees the time slot
  async cancel(id: number, user: { id: number; role: Role }) {
    const booking = await this.prisma.booking.findUnique({ where: { id } });
    if (!booking) {
      throw new NotFoundException(`Booking ${id} not found`);
    }
    if (booking.userId !== user.id && user.role !== Role.LIBRARIAN) {
      throw new ForbiddenException('You can only cancel your own bookings');
    }
    if (booking.status === BookingStatus.CANCELLED) {
      throw new BadRequestException('This booking is already cancelled');
    }
    return this.prisma.booking.update({
      where: { id },
      data: { status: BookingStatus.CANCELLED },
      include,
    });
  }
}