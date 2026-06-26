<?php

/**
 * Self-contained QR Code encoder (byte mode, error-correction level M,
 * versions 1-10). Pure PHP — no Composer/external libraries.
 *
 * Replaces the Node `qrcode` package. Produces either the raw module
 * matrix or a PNG (via GD) suitable for embedding in PDFs or HTTP responses.
 */
class QrCode
{
    private const EC_LEVEL_BITS = 0; // level M format indicator (00)

    // [ec_per_block, [ [num_blocks, data_per_block], ... ] ] for level M, v1..v10
    private const BLOCKS = [
        1  => [10, [[1, 16]]],
        2  => [16, [[1, 28]]],
        3  => [26, [[1, 44]]],
        4  => [18, [[2, 32]]],
        5  => [24, [[2, 43]]],
        6  => [16, [[4, 27]]],
        7  => [18, [[4, 31]]],
        8  => [22, [[2, 38], [2, 39]]],
        9  => [22, [[3, 36], [2, 37]]],
        10 => [24, [[4, 43], [1, 44]]],
    ];

    private const ALIGN = [
        1 => [], 2 => [6, 18], 3 => [6, 22], 4 => [6, 26], 5 => [6, 30],
        6 => [6, 34], 7 => [6, 22, 38], 8 => [6, 24, 42], 9 => [6, 26, 46], 10 => [6, 28, 50],
    ];

    private static array $expTable = [];
    private static array $logTable = [];

    private static function initGf(): void
    {
        if (self::$expTable) {
            return;
        }
        $x = 1;
        for ($i = 0; $i < 256; $i++) {
            self::$expTable[$i] = $x;
            $x <<= 1;
            if ($x & 0x100) {
                $x ^= 0x11d;
            }
        }
        for ($i = 0; $i < 255; $i++) {
            self::$logTable[self::$expTable[$i]] = $i;
        }
    }

    private static function gfMul(int $a, int $b): int
    {
        if ($a === 0 || $b === 0) {
            return 0;
        }
        return self::$expTable[(self::$logTable[$a] + self::$logTable[$b]) % 255];
    }

    private static function rsGenerator(int $degree): array
    {
        $poly = [1];
        for ($i = 0; $i < $degree; $i++) {
            $next = array_fill(0, count($poly) + 1, 0);
            foreach ($poly as $j => $coef) {
                $next[$j] ^= $coef;
                $next[$j + 1] ^= self::gfMul($coef, self::$expTable[$i]);
            }
            $poly = $next;
        }
        return $poly;
    }

    private static function rsEncode(array $data, int $ecCount): array
    {
        $gen = self::rsGenerator($ecCount);
        $res = array_merge($data, array_fill(0, $ecCount, 0));
        $dataLen = count($data);
        for ($i = 0; $i < $dataLen; $i++) {
            $coef = $res[$i];
            if ($coef !== 0) {
                foreach ($gen as $j => $g) {
                    $res[$i + $j] ^= self::gfMul($g, $coef);
                }
            }
        }
        return array_slice($res, $dataLen);
    }

    private static function totalDataCodewords(int $version): int
    {
        [, $groups] = self::BLOCKS[$version];
        $total = 0;
        foreach ($groups as [$n, $dc]) {
            $total += $n * $dc;
        }
        return $total;
    }

    private static function pickVersion(int $byteLen): int
    {
        for ($v = 1; $v <= 10; $v++) {
            $ccBits = $v >= 10 ? 16 : 8;
            $needBits = 4 + $ccBits + $byteLen * 8;
            $needCodewords = (int) ceil($needBits / 8);
            if (self::totalDataCodewords($v) >= $needCodewords) {
                return $v;
            }
        }
        throw new RuntimeException('Data too large for QR (max version 10)');
    }

    /** Build the final interleaved codeword bitstream + EC. */
    private static function buildCodewords(string $text, int $version): array
    {
        $byteLen = strlen($text);
        $ccBits = $version >= 10 ? 16 : 8;

        // Bit buffer
        $bits = [];
        $push = function (int $value, int $len) use (&$bits) {
            for ($i = $len - 1; $i >= 0; $i--) {
                $bits[] = ($value >> $i) & 1;
            }
        };

        $push(0b0100, 4);          // byte mode
        $push($byteLen, $ccBits);  // char count
        for ($i = 0; $i < $byteLen; $i++) {
            $push(ord($text[$i]), 8);
        }

        $capacityCodewords = self::totalDataCodewords($version);
        $capacityBits = $capacityCodewords * 8;

        // Terminator (up to 4 zero bits)
        $term = min(4, $capacityBits - count($bits));
        for ($i = 0; $i < $term; $i++) {
            $bits[] = 0;
        }
        // Pad to byte boundary
        while (count($bits) % 8 !== 0) {
            $bits[] = 0;
        }
        // Convert to bytes
        $dataCodewords = [];
        for ($i = 0; $i < count($bits); $i += 8) {
            $byte = 0;
            for ($j = 0; $j < 8; $j++) {
                $byte = ($byte << 1) | $bits[$i + $j];
            }
            $dataCodewords[] = $byte;
        }
        // Pad codewords
        $padBytes = [0xEC, 0x11];
        $pi = 0;
        while (count($dataCodewords) < $capacityCodewords) {
            $dataCodewords[] = $padBytes[$pi % 2];
            $pi++;
        }

        // Split into blocks, compute EC per block
        [$ecPerBlock, $groups] = self::BLOCKS[$version];
        $dataBlocks = [];
        $ecBlocks = [];
        $offset = 0;
        foreach ($groups as [$n, $dc]) {
            for ($b = 0; $b < $n; $b++) {
                $block = array_slice($dataCodewords, $offset, $dc);
                $offset += $dc;
                $dataBlocks[] = $block;
                $ecBlocks[] = self::rsEncode($block, $ecPerBlock);
            }
        }

        // Interleave data codewords
        $result = [];
        $maxData = max(array_map('count', $dataBlocks));
        for ($i = 0; $i < $maxData; $i++) {
            foreach ($dataBlocks as $blk) {
                if ($i < count($blk)) {
                    $result[] = $blk[$i];
                }
            }
        }
        // Interleave EC codewords
        for ($i = 0; $i < $ecPerBlock; $i++) {
            foreach ($ecBlocks as $blk) {
                $result[] = $blk[$i];
            }
        }
        return $result;
    }

    private static function size(int $version): int
    {
        return $version * 4 + 17;
    }

    /** Returns matrix as 2D array of 0/1 plus a reserved-mask map. */
    private static function buildMatrix(int $version, array $codewords): array
    {
        $size = self::size($version);
        $m = [];
        $reserved = [];
        for ($r = 0; $r < $size; $r++) {
            $m[$r] = array_fill(0, $size, 0);
            $reserved[$r] = array_fill(0, $size, false);
        }

        $setF = function (int $r, int $c, int $v) use (&$m, &$reserved) {
            $m[$r][$c] = $v;
            $reserved[$r][$c] = true;
        };

        // Finder pattern
        $placeFinder = function (int $row, int $col) use ($setF, $size) {
            for ($r = -1; $r <= 7; $r++) {
                for ($c = -1; $c <= 7; $c++) {
                    $rr = $row + $r;
                    $cc = $col + $c;
                    if ($rr < 0 || $cc < 0 || $rr >= $size || $cc >= $size) {
                        continue;
                    }
                    $isBorder = ($r >= 0 && $r <= 6 && ($c === 0 || $c === 6))
                        || ($c >= 0 && $c <= 6 && ($r === 0 || $r === 6));
                    $isCenter = ($r >= 2 && $r <= 4 && $c >= 2 && $c <= 4);
                    $setF($rr, $cc, ($isBorder || $isCenter) ? 1 : 0);
                }
            }
        };
        $placeFinder(0, 0);
        $placeFinder(0, $size - 7);
        $placeFinder($size - 7, 0);

        // Timing patterns
        for ($i = 8; $i < $size - 8; $i++) {
            $bit = ($i % 2 === 0) ? 1 : 0;
            if (!$reserved[6][$i]) {
                $setF(6, $i, $bit);
            }
            if (!$reserved[$i][6]) {
                $setF($i, 6, $bit);
            }
        }

        // Alignment patterns
        $centers = self::ALIGN[$version];
        foreach ($centers as $ar) {
            foreach ($centers as $ac) {
                // skip if overlapping finder
                if (($ar <= 7 && $ac <= 7) || ($ar <= 7 && $ac >= $size - 8) || ($ar >= $size - 8 && $ac <= 7)) {
                    continue;
                }
                for ($r = -2; $r <= 2; $r++) {
                    for ($c = -2; $c <= 2; $c++) {
                        $isRing = max(abs($r), abs($c)) !== 1;
                        $setF($ar + $r, $ac + $c, $isRing ? 1 : 0);
                    }
                }
            }
        }

        // Dark module
        $setF($size - 8, 8, 1);

        // Reserve format info areas
        for ($i = 0; $i <= 8; $i++) {
            if (!$reserved[8][$i]) {
                $reserved[8][$i] = true;
            }
            if (!$reserved[$i][8]) {
                $reserved[$i][8] = true;
            }
        }
        for ($i = 0; $i < 8; $i++) {
            $reserved[8][$size - 1 - $i] = true;
            $reserved[$size - 1 - $i][8] = true;
        }

        // Reserve version info (v7+)
        if ($version >= 7) {
            for ($i = 0; $i < 6; $i++) {
                for ($j = 0; $j < 3; $j++) {
                    $reserved[$i][$size - 11 + $j] = true;
                    $reserved[$size - 11 + $j][$i] = true;
                }
            }
        }

        // Place data bits (zigzag, two columns at a time, direction toggles)
        $bitIndex = 0;
        $totalBits = count($codewords) * 8;
        $col = $size - 1;
        $upward = true;
        while ($col > 0) {
            if ($col === 6) {
                $col--; // skip vertical timing column
            }
            for ($i = 0; $i < $size; $i++) {
                $row = $upward ? ($size - 1 - $i) : $i;
                for ($k = 0; $k < 2; $k++) {
                    $c = $col - $k;
                    if ($reserved[$row][$c]) {
                        continue;
                    }
                    $bit = 0;
                    if ($bitIndex < $totalBits) {
                        $byte = $codewords[$bitIndex >> 3];
                        $bit = ($byte >> (7 - ($bitIndex & 7))) & 1;
                        $bitIndex++;
                    }
                    $m[$row][$c] = $bit;
                }
            }
            $col -= 2;
            $upward = !$upward;
        }

        return [$m, $reserved];
    }

    private static function applyMask(array $m, array $reserved, int $mask): array
    {
        $size = count($m);
        for ($r = 0; $r < $size; $r++) {
            for ($c = 0; $c < $size; $c++) {
                if ($reserved[$r][$c]) {
                    continue;
                }
                $flip = false;
                switch ($mask) {
                    case 0: $flip = (($r + $c) % 2 === 0); break;
                    case 1: $flip = ($r % 2 === 0); break;
                    case 2: $flip = ($c % 3 === 0); break;
                    case 3: $flip = (($r + $c) % 3 === 0); break;
                    case 4: $flip = ((intdiv($r, 2) + intdiv($c, 3)) % 2 === 0); break;
                    case 5: $flip = ((($r * $c) % 2) + (($r * $c) % 3) === 0); break;
                    case 6: $flip = (((($r * $c) % 2) + (($r * $c) % 3)) % 2 === 0); break;
                    case 7: $flip = (((($r + $c) % 2) + (($r * $c) % 3)) % 2 === 0); break;
                }
                if ($flip) {
                    $m[$r][$c] ^= 1;
                }
            }
        }
        return $m;
    }

    private static function placeFormatInfo(array $m, int $mask): array
    {
        $size = count($m);
        $data = (self::EC_LEVEL_BITS << 3) | $mask; // 5 bits
        // BCH(15,5) error correction for format info
        $g = 0b10100110111;
        $rem = $data << 10;
        for ($i = 14; $i >= 10; $i--) {
            if (($rem >> $i) & 1) {
                $rem ^= ($g << ($i - 10));
            }
        }
        $bits = (($data << 10) | $rem) ^ 0b101010000010010;

        $getBit = function (int $i) use ($bits) {
            return ($bits >> $i) & 1;
        };
        // First copy around the top-left finder. Coords are [row, col].
        $coords1 = [
            [0, 8], [1, 8], [2, 8], [3, 8], [4, 8], [5, 8], [7, 8], [8, 8],
            [8, 7], [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0],
        ];
        for ($i = 0; $i < 15; $i++) {
            [$r, $c] = $coords1[$i];
            $m[$r][$c] = $getBit($i);
        }
        // Second copy: row 8 (top-right) + column 8 (bottom-left).
        for ($i = 0; $i < 8; $i++) {
            $m[8][$size - 1 - $i] = $getBit($i);
        }
        for ($i = 8; $i < 15; $i++) {
            $m[$size - 15 + $i][8] = $getBit($i);
        }
        // Always-dark module
        $m[$size - 8][8] = 1;
        return $m;
    }

    private static function placeVersionInfo(array $m, int $version): array
    {
        if ($version < 7) {
            return $m;
        }
        $size = count($m);
        $g = 0b1111100100101;
        $rem = $version << 12;
        for ($i = 17; $i >= 12; $i--) {
            if (($rem >> $i) & 1) {
                $rem ^= ($g << ($i - 12));
            }
        }
        $bits = ($version << 12) | $rem;
        for ($i = 0; $i < 18; $i++) {
            $bit = ($bits >> $i) & 1;
            $r = intdiv($i, 3);
            $c = $i % 3;
            $m[$r][$size - 11 + $c] = $bit;
            $m[$size - 11 + $c][$r] = $bit;
        }
        return $m;
    }

    private static function maskPenalty(array $m): int
    {
        $size = count($m);
        $penalty = 0;

        // Rule 1: runs of >=5 same color in rows and columns
        for ($r = 0; $r < $size; $r++) {
            $runColor = -1;
            $runLen = 0;
            for ($c = 0; $c < $size; $c++) {
                if ($m[$r][$c] === $runColor) {
                    $runLen++;
                } else {
                    if ($runLen >= 5) {
                        $penalty += 3 + ($runLen - 5);
                    }
                    $runColor = $m[$r][$c];
                    $runLen = 1;
                }
            }
            if ($runLen >= 5) {
                $penalty += 3 + ($runLen - 5);
            }
        }
        for ($c = 0; $c < $size; $c++) {
            $runColor = -1;
            $runLen = 0;
            for ($r = 0; $r < $size; $r++) {
                if ($m[$r][$c] === $runColor) {
                    $runLen++;
                } else {
                    if ($runLen >= 5) {
                        $penalty += 3 + ($runLen - 5);
                    }
                    $runColor = $m[$r][$c];
                    $runLen = 1;
                }
            }
            if ($runLen >= 5) {
                $penalty += 3 + ($runLen - 5);
            }
        }

        // Rule 2: 2x2 blocks
        for ($r = 0; $r < $size - 1; $r++) {
            for ($c = 0; $c < $size - 1; $c++) {
                $v = $m[$r][$c];
                if ($v === $m[$r][$c + 1] && $v === $m[$r + 1][$c] && $v === $m[$r + 1][$c + 1]) {
                    $penalty += 3;
                }
            }
        }

        // Rule 3: finder-like patterns 1:1:3:1:1
        $pattern1 = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0];
        $pattern2 = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1];
        for ($r = 0; $r < $size; $r++) {
            for ($c = 0; $c < $size - 10; $c++) {
                $match1 = true;
                $match2 = true;
                for ($k = 0; $k < 11; $k++) {
                    if ($m[$r][$c + $k] !== $pattern1[$k]) {
                        $match1 = false;
                    }
                    if ($m[$r][$c + $k] !== $pattern2[$k]) {
                        $match2 = false;
                    }
                }
                if ($match1 || $match2) {
                    $penalty += 40;
                }
            }
        }
        for ($c = 0; $c < $size; $c++) {
            for ($r = 0; $r < $size - 10; $r++) {
                $match1 = true;
                $match2 = true;
                for ($k = 0; $k < 11; $k++) {
                    if ($m[$r + $k][$c] !== $pattern1[$k]) {
                        $match1 = false;
                    }
                    if ($m[$r + $k][$c] !== $pattern2[$k]) {
                        $match2 = false;
                    }
                }
                if ($match1 || $match2) {
                    $penalty += 40;
                }
            }
        }

        // Rule 4: dark module proportion
        $dark = 0;
        foreach ($m as $row) {
            $dark += array_sum($row);
        }
        $totalModules = $size * $size;
        $percent = ($dark * 100) / $totalModules;
        $prev = (int) (floor(abs($percent - 50) / 5) * 10);
        $penalty += $prev;

        return $penalty;
    }

    /** Returns the final boolean matrix (array of arrays of 0/1). */
    public static function matrix(string $text): array
    {
        self::initGf();
        $version = self::pickVersion(strlen($text));
        $codewords = self::buildCodewords($text, $version);
        [$base, $reserved] = self::buildMatrix($version, $codewords);

        $bestMask = 0;
        $bestPenalty = PHP_INT_MAX;
        $bestMatrix = null;
        for ($mask = 0; $mask < 8; $mask++) {
            $masked = self::applyMask($base, $reserved, $mask);
            $masked = self::placeFormatInfo($masked, $mask);
            $masked = self::placeVersionInfo($masked, $version);
            $penalty = self::maskPenalty($masked);
            if ($penalty < $bestPenalty) {
                $bestPenalty = $penalty;
                $bestMask = $mask;
                $bestMatrix = $masked;
            }
        }
        return $bestMatrix;
    }

    /** Render a QR PNG and return raw bytes. */
    public static function png(string $text, int $scale = 8, int $margin = 4): string
    {
        $matrix = self::matrix($text);
        $size = count($matrix);
        $dim = ($size + 2 * $margin) * $scale;
        $img = imagecreatetruecolor($dim, $dim);
        $white = imagecolorallocate($img, 255, 255, 255);
        $black = imagecolorallocate($img, 0, 0, 0);
        imagefilledrectangle($img, 0, 0, $dim, $dim, $white);
        for ($r = 0; $r < $size; $r++) {
            for ($c = 0; $c < $size; $c++) {
                if ($matrix[$r][$c]) {
                    $x = ($c + $margin) * $scale;
                    $y = ($r + $margin) * $scale;
                    imagefilledrectangle($img, $x, $y, $x + $scale - 1, $y + $scale - 1, $black);
                }
            }
        }
        ob_start();
        imagepng($img);
        $data = ob_get_clean();
        imagedestroy($img);
        return $data;
    }
}
