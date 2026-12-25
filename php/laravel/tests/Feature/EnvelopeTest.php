<?php

it('wraps responses in the shared envelope', function () {
    $this->get('/')->assertOk()->assertJsonPath('status', 'okay')->assertJsonPath('data.language', 'PHP');
    $this->get('/books')->assertUnauthorized()->assertJsonPath('status', 'error');
});
