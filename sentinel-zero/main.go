// Sentinel Zero — single-binary OpenClaw monitoring dashboard.
//
// Modes:
//
//	sentinel-zero                          # TUI (default)
//	sentinel-zero --web                    # Web dashboard at :8080
//	sentinel-zero --web --tui              # Both simultaneously
//	sentinel-zero --json                   # JSON event stream to stdout
//	sentinel-zero --url ws://host --token X
package main

import (
	"context"
	"embed"
	"flag"
	"fmt"
	"log/slog"
	"os"
	"os/signal"
	"sync"
	"syscall"

	"github.com/openclaw/sentinel-zero/internal/client"
	"github.com/openclaw/sentinel-zero/internal/demo"
	"github.com/openclaw/sentinel-zero/internal/state"
	"github.com/openclaw/sentinel-zero/internal/stream"
	"github.com/openclaw/sentinel-zero/internal/tui"
	"github.com/openclaw/sentinel-zero/internal/web"
)

//go:embed web/static
var staticFS embed.FS

//go:embed web/templates
var templateFS embed.FS

const version = "0.1.0"

func main() {
	var (
		showWeb     = flag.Bool("web", false, "Enable web dashboard")
		showTUI     = flag.Bool("tui", false, "Enable terminal UI (default if no mode specified)")
		showJSON    = flag.Bool("json", false, "Output JSON event stream to stdout")
		gatewayURL  = flag.String("url", envOr("SENTINEL_GATEWAY_URL", "ws://127.0.0.1:18789"), "Gateway WebSocket URL")
		gatewayToken = flag.String("token", envOr("SENTINEL_GATEWAY_TOKEN", ""), "Gateway auth token")
		webAddr     = flag.String("addr", envOr("SENTINEL_WEB_ADDR", ":8080"), "Web server listen address")
		showVersion = flag.Bool("version", false, "Print version and exit")
		demoMode    = flag.Bool("demo", false, "Run with mock data (no gateway needed)")
	)
	flag.Parse()

	if *showVersion {
		fmt.Printf("sentinel-zero %s\n", version)
		os.Exit(0)
	}

	// Default to TUI if no mode specified
	if !*showWeb && !*showTUI && !*showJSON {
		*showTUI = true
	}

	log := slog.New(slog.NewTextHandler(os.Stderr, &slog.HandlerOptions{
		Level: slog.LevelInfo,
	}))

	// Set up cancellable context for OS signal handling
	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	// Create the Hub (central state broker)
	hub := state.NewHub()

	var cl *client.Client
	var wg sync.WaitGroup

	if *demoMode {
		// Populate Hub with mock data — no gateway needed
		log.Info("starting in demo mode")
		demo.Populate(hub)
		wg.Add(1)
		go func() {
			defer wg.Done()
			demo.Simulate(ctx, hub)
		}()
	} else {
		// Create the gateway client
		cfg := client.Config{
			URL:    *gatewayURL,
			Token:  *gatewayToken,
			Scopes: []string{"operator.read", "operator.write", "operator.approvals"},
		}
		var err error
		cl, err = client.New(cfg, hub)
		if err != nil {
			log.Error("failed to create client", "error", err)
			os.Exit(1)
		}

		// Start gateway connection in the background
		wg.Add(1)
		go func() {
			defer wg.Done()
			if err := cl.Connect(ctx); err != nil && ctx.Err() == nil {
				log.Error("gateway connection failed", "error", err)
			}
		}()
	}

	// Track fatal errors from output modes
	errCh := make(chan error, 3)

	// Start web server if requested
	if *showWeb {
		srv, err := web.New(hub, cl, *webAddr, staticFS, templateFS)
		if err != nil {
			log.Error("failed to create web server", "error", err)
			os.Exit(1)
		}
		wg.Add(1)
		go func() {
			defer wg.Done()
			log.Info("web dashboard", "addr", "http://localhost"+*webAddr)
			if err := srv.Run(ctx); err != nil {
				errCh <- fmt.Errorf("web server: %w", err)
			}
		}()
	}

	// Start JSON stream if requested
	if *showJSON {
		wg.Add(1)
		go func() {
			defer wg.Done()
			if err := stream.Run(ctx, hub, os.Stdout); err != nil && ctx.Err() == nil {
				errCh <- fmt.Errorf("json stream: %w", err)
			}
		}()
	}

	// Start TUI if requested (this blocks)
	if *showTUI {
		if err := tui.Run(hub, cl, ctx); err != nil {
			log.Error("TUI error", "error", err)
		}
		// TUI exit means user wants to quit
		stop()
	} else {
		// Wait for context cancellation
		<-ctx.Done()
	}

	// Disconnect the gateway client
	if cl != nil {
		cl.Disconnect()
	}

	// Wait for all goroutines to finish
	wg.Wait()

	// Report any errors
	close(errCh)
	for err := range errCh {
		log.Error("mode error", "error", err)
	}
}

func envOr(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}
