use laravel::prelude::*;
use serde::Serialize;

use crate::envelope::{Okay, okay};

const BELOW: usize = 100_000;

#[derive(Serialize)]
pub struct Primes {
    below: usize,
    count: usize,
}

pub async fn show() -> Json<Okay<Primes>> {
    okay(Primes {
        below: BELOW,
        count: count(),
    })
}

fn count() -> usize {
    let mut marked = vec![false; BELOW];

    let mut i = 2;
    while i * i < BELOW {
        if !marked[i] {
            let mut multiple = i * i;
            while multiple < BELOW {
                marked[multiple] = true;
                multiple += i;
            }
        }
        i += 1;
    }

    let mut count = 0;
    for i in 2..BELOW {
        if !marked[i] {
            count += 1;
        }
    }

    count
}
