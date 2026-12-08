/**
 * Non-destructive pre-migration check for case-insensitive duplicate user emails.
 * Run before adding a LOWER(email) unique index:
 *   npx tsx packages/db/scripts/check-duplicate-emails.ts
 */
import { prisma } from '@dealdrop/db';

async function main() {
  const duplicates = await prisma.$queryRaw<
    { lower_email: string; count: bigint; emails: string[] }[]
  >`
    SELECT LOWER(TRIM(email)) AS lower_email,
           COUNT(*)::bigint AS count,
           ARRAY_AGG(email ORDER BY created_at ASC) AS emails
    FROM users
    GROUP BY LOWER(TRIM(email))
    HAVING COUNT(*) > 1
  `;

  if (duplicates.length === 0) {
    console.log('No case-insensitive duplicate emails found. Safe to add unique index on LOWER(email).');
    return;
  }

  console.warn(`Found ${duplicates.length} duplicate email group(s):`);
  for (const row of duplicates) {
    console.warn(`- ${row.lower_email} (${row.count}): ${row.emails.join(', ')}`);
  }
  process.exitCode = 1;
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
