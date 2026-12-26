<?php

namespace App\Http\Controllers;

class PrimeController extends Controller
{
    private const BELOW = 100_000;

    public function __invoke()
    {
        return response()->json(['below' => self::BELOW, 'count' => $this->count()]);
    }

    private function count(): int
    {
        $marked = array_fill(0, self::BELOW, false);

        for ($i = 2; $i * $i < self::BELOW; $i++) {
            if (! $marked[$i]) {
                for ($multiple = $i * $i; $multiple < self::BELOW; $multiple += $i) {
                    $marked[$multiple] = true;
                }
            }
        }

        $count = 0;
        for ($i = 2; $i < self::BELOW; $i++) {
            if (! $marked[$i]) {
                $count++;
            }
        }

        return $count;
    }
}
