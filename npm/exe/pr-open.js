#!/usr/bin/env node
import { PullRequestCLI } from '../dist/index.js';

process.exitCode = await PullRequestCLI.start();
