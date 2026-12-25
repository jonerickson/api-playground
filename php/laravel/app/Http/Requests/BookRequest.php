<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class BookRequest extends FormRequest
{
    /**
     * Laravel treats a body it cannot read as an empty one, so this checks it first.
     */
    protected function prepareForValidation(): void
    {
        json_decode($this->getContent());
        abort_if(json_last_error() !== JSON_ERROR_NONE, 400, 'The request body is not valid JSON.');
    }

    /**
     * @return array<string, string>
     */
    public function rules(): array
    {
        $presence = $this->isMethod('PUT') ? 'sometimes|required' : 'required';

        return [
            'title' => "$presence|string|max:255",
            'author' => "$presence|string|max:255",
        ];
    }
}
