<?php

namespace App\Exceptions;

/** A business rule refused the action; rendered as HTTP 422 with the message. */
class RuleViolation extends \RuntimeException {}
