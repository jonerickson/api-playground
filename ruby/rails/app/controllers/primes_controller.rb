class PrimesController < ApplicationController
  BELOW = 100_000

  before_action :authenticate

  def show
    okay({ below: BELOW, count: count_primes(BELOW) })
  end

  private

  def count_primes(below)
    marked = Array.new(below, false)
    i = 2
    while i * i < below
      (i * i).step(below - 1, i) { |multiple| marked[multiple] = true } unless marked[i]
      i += 1
    end

    count = 0
    (2...below).each { |number| count += 1 unless marked[number] }
    count
  end
end
