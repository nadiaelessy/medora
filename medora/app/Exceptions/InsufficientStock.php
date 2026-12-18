<?php
namespace App\Exceptions;

class InsufficientStock extends \RuntimeException
{
    public function __construct(public int $available, public int $requested)
    {
        parent::__construct("الكمية المتاحة $available أقل من المطلوبة $requested");
    }
}
