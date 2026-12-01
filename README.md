# Library Management System

The data layer for a library's book catalog, built with NestJS, Prisma and PostgreSQL (hosted on Neon). The required files and their code are shown below, and each one is also in the repository at the path given.

## api/prisma/schema.prisma

Defines the `Role` enum, `User`, `Genre`, `Book` (with a `genreId` foreign key and `@relation`) and `Review`.

    generator client {
      provider = "prisma-client-js"
    }

    datasource db {
      provider = "postgresql"
      url      = env("DATABASE_URL")
    }

    enum Role {
      PATRON
      LIBRARIAN
    }

    model User {
      id        Int      @id @default(autoincrement())
      email     String   @unique
      name      String
      role      Role     @default(PATRON)
      createdAt DateTime @default(now())
      reviews   Review[]
    }

    model Genre {
      id    Int    @id @default(autoincrement())
      name  String @unique
      books Book[]
    }

    model Book {
      id              Int      @id @default(autoincrement())
      title           String
      author          String
      isbn            String   @unique
      publishedYear   Int
      copiesAvailable Int      @default(1)
      genreId         Int
      genre           Genre    @relation(fields: [genreId], references: [id])
      reviews         Review[]
      createdAt       DateTime @default(now())

      @@index([genreId])
    }

    model Review {
      id        Int      @id @default(autoincrement())
      bookId    Int
      userId    Int
      rating    Int
      comment   String?
      createdAt DateTime @default(now())
      book      Book     @relation(fields: [bookId], references: [id])
      user      User     @relation(fields: [userId], references: [id])

      @@unique([bookId, userId])
    }

## api/src/prisma/prisma.service.ts

Extends `PrismaClient`, implements `OnModuleInit` and calls `this.$connect()` inside `onModuleInit()`.

    import { Injectable, OnModuleInit } from '@nestjs/common';
    import { PrismaClient } from '@prisma/client';

    @Injectable()
    export class PrismaService extends PrismaClient implements OnModuleInit {
      async onModuleInit() {
        await this.$connect();
      }
    }

## api/.env.example

A placeholder only. The real `.env` is never committed.

    DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/DATABASE?sslmode=require"

## Schema Decisions

**Book references Genre instead of embedding it.** Each `Book` stores a `genreId` foreign key that points to one row in the `Genre` table, instead of carrying a copy of the genre inside the book.

- **One source of truth.** A genre's name lives in one row, so renaming "Technology" is one update. Embedded copies could drift apart.
- **Genres exist on their own.** A genre can be created and kept even when it has no books.
- **Integrity from the database.** The foreign key stops a book pointing to a genre that does not exist.
- **Fast queries.** "All books in a genre" filters on `genreId`, and `@@index([genreId])` keeps it fast.

Other decisions: `Role` is an enum so only `PATRON` or `LIBRARIAN` is allowed; `User.email` and `Book.isbn` are `@unique`; `@@unique([bookId, userId])` allows one review per user per book.

## api/prisma/seed.ts

Inserts 4 genres (Fiction, Science, History, Technology), 16 books spread across them (4 per genre), and 2 users. The core of the script:

    await prisma.genre.createMany({
      data: genreNames.map((name) => ({ name })),
    });

    await prisma.book.createMany({
      data: books.map(([title, author, publishedYear, genre], index) => ({
        title,
        author,
        publishedYear,
        isbn: `978-0-000-${String(index + 1).padStart(4, '0')}-0`,
        copiesAvailable: 3,
        genreId: genreIdByName[genre],
      })),
    });

## Setup

1. `cd api` then `npm install`
2. Copy `.env.example` to `.env` and put your PostgreSQL connection string in `DATABASE_URL`.
3. `npx prisma migrate dev` creates the tables (the SQL is in `api/prisma/migrations`).
4. `npx prisma db seed` inserts the sample data.

## Prisma vs a document database

In a document database such as MongoDB, my first instinct would be to put the genre inside each book document. In Prisma I had to define the relationship first, and the schema, foreign key and migration made me think about how the data connects before I wrote any of it. Seeding also felt different, because I had to create the genres first so each book had a real `genreId`.
## Week 2: Catalog API and authentication

Run the API with `cd api && npm run start:dev` (needs `DATABASE_URL` and `JWT_SECRET` in `api/.env`, see `api/.env.example`). Demo accounts from the seed: `librarian@example.com` / `Librarian123!` and `patron@example.com` / `Patron123!`. A Postman collection with every endpoint is in `docs/postman_collection.json`.

| Method | Path | Access |
|---|---|---|
| POST | `/auth/register` | public, always creates a PATRON |
| POST | `/auth/login` | public, rate-limited to 10 per minute |
| GET | `/users/profile` | any logged-in user |
| GET, POST, PATCH, DELETE | `/genres`, `/genres/:id` | GET public, the rest LIBRARIAN only |
| GET | `/books?genreId=&search=&page=&limit=` | public |
| POST, PATCH, DELETE | `/books`, `/books/:id` | LIBRARIAN only |

**Passwords** are hashed with bcrypt before they are saved, and the role is never read from the register request.

**Roles guard** (`api/src/auth/roles.guard.ts`) compares `req.user.role` with the roles listed in `@Roles()`:

    const required = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required || required.length === 0) return true;
    const request = context.switchToHttp().getRequest();
    return !!request.user && required.includes(request.user.role);

**Filtering, search and pagination** (`api/src/books/books.service.ts`) builds a Prisma `where` from the query and applies `skip` and `take`:

    const where: Prisma.BookWhereInput = {};
    if (genreId) where.genreId = genreId;
    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { author: { contains: search, mode: 'insensitive' } },
      ];
    }
    this.prisma.book.findMany({ where, skip: (page - 1) * limit, take: limit });

**Validation** uses `class-validator` decorators on every DTO field, and `main.ts` enables `ValidationPipe({ whitelist: true })` and `enableCors()`.

## Week 3: React catalog client

The patron-facing catalog is a React + Vite app in `client/`. Start the API first (`cd api && npm run start:dev`), then run `cd client && npm install && npm run dev` and open http://localhost:5173. `client/.env` holds `VITE_API_URL=http://localhost:3000`, which is only the API address and not a secret.

| File | What it does |
|---|---|
| `client/src/main.jsx` | wraps `<App />` in `<BrowserRouter>` |
| `client/src/App.jsx` | routes for `/` and `/books/:id` |
| `client/src/pages/HomePage.jsx` | holds the shared search, genre and sort state and renders `SearchBar` and `BookGrid` |
| `client/src/components/BookGrid.jsx` | fetches `GET /books` with `genreId` and `search`, with loading (skeleton), error and empty states |
| `client/src/components/BookCard.jsx` | renders one book, used with `key={book.id}` |
| `client/src/components/SearchBar.jsx` | debounces typing with `setTimeout` and a cleanup |
| `client/src/pages/BookDetail.jsx` | reads the id with `useParams()` and fetches `GET /books/:id` |

**Debounce** (`SearchBar.jsx`) waits 400 ms after the last keystroke before calling `onSearch`, and the cleanup cancels the timer when the user types again:

    useEffect(() => {
      const timer = setTimeout(() => onSearch(text.trim()), 400);
      return () => clearTimeout(timer);
    }, [text, onSearch]);

**Fetching with filters** (`BookGrid.jsx`) builds the query string from the shared state and aborts stale requests:

    const params = new URLSearchParams({ limit: '100' });
    if (genreId) params.set('genreId', genreId);
    if (search) params.set('search', search);
    fetch(`${API_URL}/books?${params}`, { signal: controller.signal });

Stretch tasks done: a sort control (title or author) and a skeleton-loading UI.

## Week 4: State, auth and booking in the client

| File | What it does |
|---|---|
| `client/src/context/ReadingListContext.jsx` | a reducer for `ADD_BOOK`, `REMOVE_BOOK` and `CLEAR_LIST`, saved to and restored from localStorage |
| `client/src/App.jsx` | wraps its routes in `<ReadingListProvider>` |
| `client/src/pages/LoginPage.jsx`, `RegisterPage.jsx` | controlled forms posting to `/auth/login` and `/auth/register`, storing the JWT in localStorage under `token` |
| `client/src/components/ProtectedRoute.jsx` | redirects to `/login` when there is no token, otherwise renders its children |
| `client/src/pages/SpaceBookingPage.jsx` | a controlled form with a space dropdown and date, start and end time inputs, with validation |
| `client/src/components/Navbar.jsx` | shows the reading list count from `ReadingListContext` |

**The reducer** (`ReadingListContext.jsx`):

    export function readingListReducer(state, action) {
      switch (action.type) {
        case 'ADD_BOOK':
          if (state.some((book) => book.id === action.book.id)) return state;
          return [...state, action.book];
        case 'REMOVE_BOOK':
          return state.filter((book) => book.id !== action.id);
        case 'CLEAR_LIST':
          return [];
        default:
          return state;
      }
    }

**The protected route** (`ProtectedRoute.jsx`):

    const { token } = useAuth();
    if (!token) return <Navigate to="/login" replace state={{ from: location }} />;
    return children;

The register endpoint returns the new user and not a token, so the register page logs in straight after registering to get the JWT. The route guard only hides pages; the real protection is the `JwtAuthGuard` and `RolesGuard` on the API.

Stretch task done: a guest's reading list is saved under `readingList:guest`, and when someone logs in it is merged into their own list (`readingList:<userId>`) and the guest list is removed. The booking form has no API endpoint yet, so a valid request is only recorded on the page.

## Week 5: Borrow requests, fines and space bookings

Run the API with `cd api && npm run start:dev`. Run the unit tests with `cd api && npm test`. The tables were added with `npx prisma migrate dev` (see `api/prisma/migrations`).

| Method | Path | Access | What it does |
|---|---|---|---|
| POST | `/borrow-requests` | logged in | creates a PENDING request for each book id sent (the reading list) |
| GET | `/borrow-requests/mine` | logged in | the user's own requests |
| GET | `/borrow-requests?status=` | LIBRARIAN | admin list, with paging |
| PATCH | `/borrow-requests/:id` | LIBRARIAN | moves the status on; sets the due date at checkout; works out the fine on return |
| GET | `/bookings/spaces` | logged in | lists the bookable spaces |
| POST | `/bookings` | logged in | books a space, after a conflict check |
| GET | `/bookings/mine` | logged in | the user's own bookings |
| GET | `/bookings?spaceId=&status=` | LIBRARIAN | admin view of all bookings |
| PATCH | `/bookings/:id/cancel` | owner or LIBRARIAN | cancels a booking and frees the slot |

**Borrow status flow:** PENDING goes to APPROVED or REJECTED, APPROVED goes to CHECKED_OUT or REJECTED, and CHECKED_OUT goes to RETURNED. Checking out takes one copy off the shelf, only if one is left, and returning puts it back. Any other change gets a 400.

**Fine calculator** (`api/src/borrow-requests/fine-calculator.ts`) is a pure, typed function. A part day counts as a full day, and a return on or before the due date costs nothing:

    export function calculateFine(dueDate: Date, returnDate: Date, ratePerDay: number): number {
      const lateMs = returnDate.getTime() - dueDate.getTime();
      if (lateMs <= 0) return 0;
      const daysLate = Math.ceil(lateMs / MS_PER_DAY);
      return Math.round(daysLate * ratePerDay * 100) / 100;
    }

Its Jest test (`fine-calculator.spec.ts`) covers an on-time return, a late return, a part day, rounding and bad input.

**Booking conflict check** (`api/src/bookings/bookings.service.ts`) looks for a confirmed booking in the same space that starts before the new one ends and ends after the new one starts, and throws `ConflictException` if it finds one. The space row is locked inside the transaction, so two requests at the same moment cannot both succeed:

    await tx.$queryRaw`SELECT id FROM "Space" WHERE id = ${dto.spaceId} FOR UPDATE`;
    const clash = await tx.booking.findFirst({
      where: {
        spaceId: dto.spaceId,
        status: BookingStatus.CONFIRMED,
        startTime: { lt: end },
        endTime: { gt: start },
      },
    });
    if (clash) throw new ConflictException('... is already booked ...');

The library's opening hours are checked in the client form only. The server checks that the end is after the start, that the booking is not in the past, and that it lasts at most 4 hours.
